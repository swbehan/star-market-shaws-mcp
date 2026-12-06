import type { Coupon } from "@smsmcp/shared";

const PROGRAM_LABEL: Record<Coupon["program"], string> = {
  manufacturer: "manufacturer",
  store: "store",
  "for-u": "for U",
};

/** One line per coupon, ending with the id that clip_coupons takes. */
export function formatCoupon(coupon: Coupon): string {
  const parts = [
    `${coupon.name}: ${coupon.value ?? coupon.description}`,
    PROGRAM_LABEL[coupon.program],
    coupon.clipped ? "clipped" : "not clipped",
  ];
  if (coupon.minQuantity !== null) parts.push(`min ${coupon.minQuantity}`);
  if (coupon.endsOn !== null) parts.push(`ends ${coupon.endsOn}`);
  if (coupon.productIds.length > 0) parts.push(`for ${coupon.productIds.join(", ")}`);
  return `${parts.join(" · ")} [coupon ${coupon.id}]`;
}
