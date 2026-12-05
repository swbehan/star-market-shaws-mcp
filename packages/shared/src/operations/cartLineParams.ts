import { z } from "zod";
import { InvalidInputError } from "../errors/InvalidInputError";
import type { CartEntry } from "../parsers/cartEntries";

export const productIdSchema = z.string().regex(/^\d+$/, "product ids are numbers");
export const quantitySchema = z.number().int().min(1).max(99);

export const QuantityParamsSchema = z.strictObject({
  productId: productIdSchema,
  quantity: quantitySchema,
});
export type QuantityParams = z.infer<typeof QuantityParamsSchema>;

/** The line for a product, or the error Claude sees when it isn't in the cart. */
export function requireLine(line: CartEntry | undefined, productId: string): CartEntry {
  if (!line) throw new InvalidInputError(`${productId} isn't in your cart`);
  return line;
}
