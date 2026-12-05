import { z } from "zod";

/** A product as Claude sees it. Strict, so nothing personal can ride along. */
export const ProductSchema = z.strictObject({
  id: z.string(),
  upc: z.string(),
  name: z.string(),
  size: z.string().nullable(),
  price: z.number(),
  regularPrice: z.number().nullable(),
  onSale: z.boolean(),
  promo: z.string().nullable(),
  promoEnds: z.string().nullable(),
  unitPrice: z.strictObject({ amount: z.number(), unit: z.string() }).nullable(),
  soldByWeight: z.boolean(),
  averageWeightLb: z.number().nullable(),
  inStock: z.boolean(),
  aisle: z.string().nullable(),
  maxQuantity: z.number().nullable(),
  couponIds: z.array(z.string()),
});

export type Product = z.infer<typeof ProductSchema>;
