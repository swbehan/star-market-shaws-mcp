import { z } from "zod";

/** One coupon as Claude sees it. The site's clip ids and other account fields never get here. */
export const CouponSchema = z.strictObject({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  value: z.string().nullable(),
  program: z.enum(["manufacturer", "store", "for-u"]),
  clipped: z.boolean(),
  endsOn: z.string().nullable(),
  minQuantity: z.number().nullable(),
  productIds: z.array(z.string()),
});

export const ClipResultSchema = z.strictObject({
  couponId: z.string(),
  outcome: z.enum(["clipped", "already-clipped", "refused", "not-in-cart"]),
  reason: z.string().optional(),
});

export type Coupon = z.infer<typeof CouponSchema>;
export type ClipResult = z.infer<typeof ClipResultSchema>;
