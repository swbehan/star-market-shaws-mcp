import { cartItems, readCartReply } from "./cartReply";

export type CartEntry = { productId: string; entryId: number; quantity: number };

/** The minimal view write calls need: which line holds a product, and its site entry id. */
export function cartEntries(raw: unknown, operation = "cart"): CartEntry[] {
  return cartItems(readCartReply(raw, operation)).map((item) => ({
    productId: item.itemId,
    entryId: item.entryId,
    quantity: item.qty,
  }));
}
