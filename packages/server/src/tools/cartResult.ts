import { ApiChangedError, type Cart, CartSchema } from "@smsmcp/shared";
import type { AddedItemsStore } from "../config/AddedItemsStore";
import { formatCart } from "./formatCart";

/**
 * Checks the extension's cart reply, forgets Claude's items that are no longer in it (so an
 * item the user later adds back counts as theirs), and marks who added each line.
 */
export function readCart(raw: unknown, added: AddedItemsStore): Cart {
  const reply = CartSchema.safeParse(raw);
  if (!reply.success) throw new ApiChangedError("cart");
  const cart = reply.data;
  added.keepOnly(
    cart.banner,
    cart.lines.map((line) => line.productId),
  );
  return markWhoAdded(cart, added);
}

export function inCart(cart: Cart, productId: string): boolean {
  return cart.lines.some((line) => line.productId === productId);
}

export function markWhoAdded(cart: Cart, added: AddedItemsStore): Cart {
  const lines = cart.lines.map((line) => ({
    ...line,
    addedBy: added.has(cart.banner, line.productId) ? ("claude" as const) : ("user" as const),
  }));
  return { ...cart, lines };
}

/** A sentence about the change, a note if the store capped the quantity, then the cart. */
export function changeText(summary: string, cart: Cart, productId: string, asked?: number): string {
  const line = cart.lines.find((candidate) => candidate.productId === productId);
  const capped =
    line && asked !== undefined && line.quantity < asked
      ? ` The store limits this item to ${line.quantity}; quantity set to ${line.quantity}.`
      : "";
  return `${summary}${capped}\n${formatCart(cart)}`;
}

/** Update and remove leave the user's own items alone unless the user asked. */
export function userItemRefusal(
  added: AddedItemsStore,
  productId: string,
  userAsked: boolean,
): string | null {
  if (userAsked || added.addedAnywhere(productId)) return null;
  return `Claude didn't add ${productId}. If it's in the cart, the user put it there: ask them first, then call again with user_asked: true.`;
}
