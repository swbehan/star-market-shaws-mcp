import { z } from "zod";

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

export type CartLine = z.infer<typeof CartLineSchema>;
export type Cart = z.infer<typeof CartSchema>;
