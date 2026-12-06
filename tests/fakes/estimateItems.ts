import type { Coupon, Product } from "@smsmcp/shared";

/** A product, a coupon on it, and an order of it, for estimate tests. */
export const product = (over: Partial<Product> = {}): Product => ({
  id: "1",
  upc: "0001",
  name: "Cheese",
  size: null,
  price: 3.49,
  regularPrice: 3.99,
  onSale: true,
  promo: null,
  promoEnds: null,
  unitPrice: null,
  soldByWeight: false,
  averageWeightLb: null,
  inStock: true,
  aisle: null,
  maxQuantity: null,
  couponIds: ["c1"],
  ...over,
});

export const coupon = (over: Partial<Coupon> = {}): Coupon => ({
  id: "c1",
  name: "Cheese coupon",
  description: "",
  value: "$2.49 each",
  program: "manufacturer",
  clipped: false,
  endsOn: null,
  minQuantity: null,
  productIds: ["1"],
  ...over,
});

export const order = (quantity = 2) => [{ productId: "1", quantity }];
