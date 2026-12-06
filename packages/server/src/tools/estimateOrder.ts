import type { Coupon, Product } from "@smsmcp/shared";
import { couponValue } from "./couponValue";

export type EstimateLine = {
  productId: string;
  name: string;
  quantity: number;
  regular: number;
  member: number;
  coupon: { id: string; saving: number } | null;
  notCounted: { id: string; why: string }[];
  note: string | null;
};

export type Estimate = {
  lines: EstimateLine[];
  missing: string[];
  regularTotal: number;
  memberSavings: number;
  couponSavings: number;
  estimatedTotal: number;
};

type Counted = { id: string; saving: number } | { id: string; why: string };

const cents = (amount: number) => Math.round(amount * 100) / 100;

function savingFor(product: Product, coupon: Coupon, quantity: number): Counted {
  const value = couponValue(coupon.value);
  if (!value) return { id: coupon.id, why: "value can't be worked out" };
  if (value.kind === "off") {
    const needed = coupon.minQuantity ?? 1;
    if (quantity < needed) return { id: coupon.id, why: `needs ${needed}` };
    return { id: coupon.id, saving: value.amount };
  }
  if (value.kind === "each") {
    return { id: coupon.id, saving: Math.max(0, product.price - value.price) * quantity };
  }
  const perLb = product.unitPrice;
  if (!product.soldByWeight || perLb?.unit !== "lb" || product.averageWeightLb === null) {
    return { id: coupon.id, why: "needs an item sold by the pound with a known weight" };
  }
  const per = Math.max(0, perLb.amount - value.price) * product.averageWeightLb;
  return { id: coupon.id, saving: per * quantity };
}

function lineFor(product: Product, quantity: number, coupons: Coupon[]): EstimateLine {
  const line: EstimateLine = {
    productId: product.id,
    name: product.name,
    quantity,
    regular: (product.regularPrice ?? product.price) * quantity,
    member: product.price * quantity,
    coupon: null,
    notCounted: [],
    note: product.inStock ? null : "out of stock",
  };
  if (!product.inStock) return line;
  const results = coupons.map((coupon) => savingFor(product, coupon, quantity));
  const counted = results.filter((r): r is { id: string; saving: number } => "saving" in r);
  const best = counted.reduce<(typeof counted)[number] | null>(
    (top, r) => (top === null || r.saving > top.saving ? r : top),
    null,
  );
  line.coupon = best && best.saving > 0 ? best : null;
  line.notCounted = results
    .filter((r) => r !== line.coupon)
    .map((r) => ({ id: r.id, why: "why" in r ? r.why : "one coupon per item" }));
  return line;
}

/** A calculator only: current prices and the coupons the store linked to each product. */
export function estimateOrder(
  items: { productId: string; quantity: number }[],
  data: { products: Product[]; coupons: Coupon[] },
  couponIds?: string[],
): Estimate {
  const lines: EstimateLine[] = [];
  const missing: string[] = [];
  for (const { productId, quantity } of items) {
    const product = data.products.find((candidate) => candidate.id === productId);
    if (!product) {
      missing.push(productId);
      continue;
    }
    const linked = data.coupons.filter(
      (coupon) =>
        product.couponIds.includes(coupon.id) && (!couponIds || couponIds.includes(coupon.id)),
    );
    lines.push(lineFor(product, quantity, linked));
  }
  const counted = lines.filter((line) => line.note === null);
  const sum = (pick: (line: EstimateLine) => number) =>
    counted.reduce((total, line) => total + pick(line), 0);
  const regular = sum((line) => line.regular);
  const member = sum((line) => line.member);
  const coupon = sum((line) => line.coupon?.saving ?? 0);
  return {
    lines: lines.map((line) => ({
      ...line,
      regular: cents(line.regular),
      member: cents(line.member),
      coupon: line.coupon && { ...line.coupon, saving: cents(line.coupon.saving) },
    })),
    missing,
    regularTotal: cents(regular),
    memberSavings: cents(regular - member),
    couponSavings: cents(coupon),
    estimatedTotal: cents(member - coupon),
  };
}
