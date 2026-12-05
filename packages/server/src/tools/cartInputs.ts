import { z } from "zod";

export const productIdInput = z
  .string()
  .regex(/^\d+$/, "product ids are numbers")
  .describe("The id from search_products or get_cart");

export const quantityInput = z
  .number()
  .int()
  .min(1)
  .max(99)
  .describe("How many (1-99). For items sold by weight, this counts pieces, not pounds");

export const userAskedInput = z
  .boolean()
  .default(false)
  .describe("Set true only when the user asked to change an item they added themselves");
