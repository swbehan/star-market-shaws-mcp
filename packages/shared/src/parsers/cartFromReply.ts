import type { BannerId } from "../banners/Banner";
import type { Cart, CartLine } from "../domain/Cart";
import { cartSavings } from "./cartSavings";
import { type CartItem, cartItems, readCartReply } from "./cartReply";

function lineFrom(item: CartItem): CartLine {
  const soldByWeight = item.sellByWeight === "P";
  return {
    productId: item.itemId,
    upc: item.upc,
    name: item.name,
    quantity: item.qty,
    price: item.price,
    regularPrice: item.basePrice,
    lineTotal: item.totalPrice ?? 0,
    soldByWeight,
    weightLb: soldByWeight ? (item.selectedWeight ?? null) : null,
    available: (item.isAvailable ?? true) && !(item.isOOS ?? false),
    savings: cartSavings(item.savings),
  };
}

/** The site's cart reply as Claude sees it: lines from every site cart, and the site's totals. */
export function cartFromReply(raw: unknown, banner: BannerId, operation = "cart"): Cart {
  const reply = readCartReply(raw, operation);
  const summary = reply.multiCartSummary;
  return {
    banner,
    lines: cartItems(reply).map(lineFrom),
    regularTotal: summary.originalTransactionTotal,
    estimatedTotal: summary.transactionTotal,
    savings: summary.totalEstimatedSavings,
    totalWithFees: summary.finalTransactionTotal,
  };
}
