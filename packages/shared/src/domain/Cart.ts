import { z } from "zod";

/** A coupon or store promotion applied to a cart line. The site's clip ids are never kept. */
export const CouponSavingSchema = z.strictObject({
  couponId: z.string(),
  kind: z.enum(["coupon", "promotion"]),
  text: z.string(),
  amount: z.number(),
  clipped: z.boolean(),
});

/** One cart line as Claude sees it. `addedBy` is filled in by the server, never the extension. */
export const CartLineSchema = z.strictObject({
  productId: z.string(),
  upc: z.string(),
  name: z.string(),
  quantity: z.number(),
  price: z.number(),
  regularPrice: z.number(),
  lineTotal: z.number(),
  soldByWeight: z.boolean(),
  weightLb: z.number().nullable(),
  available: z.boolean(),
  savings: z.array(CouponSavingSchema),
  addedBy: z.enum(["claude", "user"]).optional(),
});

/** The whole cart with the site's own totals. Strict, so no account field can ride along. */
export const CartSchema = z.strictObject({
  banner: z.enum(["starmarket", "shaws"]),
  lines: z.array(CartLineSchema),
  regularTotal: z.number(),
  estimatedTotal: z.number(),
  savings: z.number(),
  totalWithFees: z.number(),
});

export type CouponSaving = z.infer<typeof CouponSavingSchema>;
export type CartLine = z.infer<typeof CartLineSchema>;
export type Cart = z.infer<typeof CartSchema>;
