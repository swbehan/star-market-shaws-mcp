import { z } from "zod";
import { ApiChangedError } from "../errors/ApiChangedError";
import { CartRejectedError } from "../errors/CartRejectedError";

const numberish = z.union([z.number(), z.string()]).transform(Number);

/** The line fields we read. Everything else in the site's cart, including account ids, is dropped. */
export const CartItemSchema = z.object({
  itemId: z.union([z.number(), z.string()]).transform(String),
  entryId: z.number(),
  upc: z.union([z.number(), z.string()]).transform(String),
  name: z.string(),
  qty: numberish,
  price: numberish,
  basePrice: numberish,
  totalPrice: numberish,
  sellByWeight: z.string().optional().nullable(),
  selectedWeight: numberish.optional().nullable(),
  isAvailable: z.boolean().optional(),
  isOOS: z.boolean().optional(),
});

const CartReplySchema = z.object({
  multiCartSummary: z.object({
    originalTransactionTotal: numberish,
    transactionTotal: numberish,
    totalEstimatedSavings: numberish,
    finalTransactionTotal: numberish,
  }),
  carts: z.array(z.object({ cartItemsList: z.array(CartItemSchema).optional().nullable() })),
  errors: z.array(z.unknown()).optional().nullable(),
});

export type CartReply = z.infer<typeof CartReplySchema>;
export type CartItem = z.infer<typeof CartItemSchema>;

function reasonOf(error: unknown): string {
  const message = (error as { message?: unknown } | null)?.message;
  return typeof message === "string" && message.trim() ? message.slice(0, 200) : "no reason given";
}

/** Validates the site's cart reply. A listed error is the store refusing; any other mismatch is a changed site. */
export function readCartReply(raw: unknown, operation = "cart"): CartReply {
  const reply = CartReplySchema.safeParse(raw);
  if (!reply.success) throw new ApiChangedError(operation);
  const [firstError] = reply.data.errors ?? [];
  if (firstError !== undefined) throw new CartRejectedError(reasonOf(firstError));
  return reply.data;
}

export function cartItems(reply: CartReply): CartItem[] {
  return reply.carts.flatMap((cart) => cart.cartItemsList ?? []);
}
