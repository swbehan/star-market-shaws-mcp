import type { BannerId } from "../banners/Banner";
import type { Cart, CartLine } from "../domain/Cart";
import { ApiChangedError } from "../errors/ApiChangedError";
import { cartSavings } from "./cartSavings";
import { type CartItem, cartItems, readCartReply } from "./cartReply";

function lineTotalOf(item: CartItem, available: boolean, operation: string): number {
  if (item.totalPrice != null) return item.totalPrice;
  if (available) throw new ApiChangedError(operation);
  return 0;
}

function lineFrom(item: CartItem, operation: string): CartLine {
  const soldByWeight = item.sellByWeight === "P";
  const available = (item.isAvailable ?? true) && !(item.isOOS ?? false);
  return {
    productId: item.itemId,
    upc: item.upc,
    name: item.name,
    quantity: item.qty,
    price: item.price,
    regularPrice: item.basePrice,
    lineTotal: lineTotalOf(item, available, operation),
    soldByWeight,
    weightLb: soldByWeight ? (item.selectedWeight ?? null) : null,
    available,
    savings: cartSavings(item.savings, operation),
  };
}

/** The site's cart reply as Claude sees it: lines from every site cart, and the site's totals. */
export function cartFromReply(raw: unknown, banner: BannerId, operation = "cart"): Cart {
  const reply = readCartReply(raw, operation);
  const summary = reply.multiCartSummary;
  return {
    banner,
    lines: cartItems(reply).map((item) => lineFrom(item, operation)),
    regularTotal: summary.originalTransactionTotal,
    estimatedTotal: summary.transactionTotal,
    savings: summary.totalEstimatedSavings,
    totalWithFees: summary.finalTransactionTotal,
  };
}
