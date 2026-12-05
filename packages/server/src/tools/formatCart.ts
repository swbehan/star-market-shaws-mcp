import type { Cart, CartLine } from "@smsmcp/shared";

const money = (amount: number) => `$${amount.toFixed(2)}`;

function lineText(line: CartLine): string {
  const weight = line.weightLb !== null ? ` (~${line.weightLb} lb)` : "";
  const unavailable = line.available ? "" : " (unavailable)";
  const who = line.addedBy === "claude" ? "Claude" : "you";
  return `${line.name} × ${line.quantity}${weight} — ${money(line.lineTotal)}${unavailable} [id ${line.productId}, added by ${who}]`;
}

/** One line per item, then the site's own totals. */
export function formatCart(cart: Cart): string {
  if (cart.lines.length === 0) return "Your cart is empty.";
  const totals = [
    `Regular ${money(cart.regularTotal)}`,
    `Savings ${money(cart.savings)}`,
    `Estimated ${money(cart.estimatedTotal)}`,
    `With fees ${money(cart.totalWithFees)}`,
  ].join(" · ");
  return [...cart.lines.map(lineText), totals].join("\n");
}
