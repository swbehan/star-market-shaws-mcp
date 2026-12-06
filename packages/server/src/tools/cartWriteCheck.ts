import type { Cart } from "@smsmcp/shared";
import type { AddedItemsStore } from "../config/AddedItemsStore";

/**
 * Update and remove look at the cart before writing. Returns why the change can't go ahead,
 * or null to go ahead.
 */
export function cartWriteCheck(
  cart: Cart,
  productId: string,
  userAsked: boolean,
  added: AddedItemsStore,
): string | null {
  const lines = cart.lines.filter((line) => line.productId === productId).length;
  if (lines === 0) return `${productId} isn't in your cart.`;
  if (lines > 1)
    return `${productId} is on ${lines} lines in your cart. Change it on the store's site; Claude only changes items on one line.`;
  if (!userAsked && !added.has(cart.banner, productId))
    return `The user added ${productId} themselves. Ask them first, then call again with user_asked: true.`;
  return null;
}
