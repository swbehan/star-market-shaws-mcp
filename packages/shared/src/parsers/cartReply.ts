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
  totalPrice: numberish.optional().nullable(),
  sellByWeight: z.string().optional().nullable(),
  selectedWeight: numberish.optional().nullable(),
  isAvailable: z.boolean().optional(),
  isOOS: z.boolean().optional(),
  savings: z.unknown().optional(),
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

const RefusalSchema = z.object({ errors: z.array(z.unknown()).min(1) });
/** Digit runs, emails, tokens and UUIDs could be account data, so such a reason is never passed on. */
export const MAY_HOLD_ACCOUNT_DATA = /\d{4,}|@|eyJ|[0-9a-f]{8}-[0-9a-f]{4}/i;

/** A store's refusal text that is safe to pass on, or "no reason given". */
export function safeReason(message: unknown): string {
  if (typeof message !== "string" || !message.trim()) return "no reason given";
  if (MAY_HOLD_ACCOUNT_DATA.test(message)) return "no reason given";
  return message.slice(0, 200);
}

function reasonOf(error: unknown): string {
  return safeReason((error as { message?: unknown } | null)?.message);
}

/** The store's refusal in a reply body, whatever else the body holds or lacks. */
export function rejectionIn(raw: unknown): CartRejectedError | null {
  const refusal = RefusalSchema.safeParse(raw);
  return refusal.success ? new CartRejectedError(reasonOf(refusal.data.errors[0])) : null;
}

/** Validates the site's cart reply. A listed error is the store refusing; any other mismatch is a changed site. */
export function readCartReply(raw: unknown, operation = "cart"): CartReply {
  const rejection = rejectionIn(raw);
  if (rejection) throw rejection;
  const reply = CartReplySchema.safeParse(raw);
  if (!reply.success) throw new ApiChangedError(operation);
  return reply.data;
}

export function cartItems(reply: CartReply): CartItem[] {
  return reply.carts.flatMap((cart) => cart.cartItemsList ?? []);
}
