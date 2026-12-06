import type { Cart, CartLine, CouponSaving } from "@smsmcp/shared";

const money = (amount: number) => `$${amount.toFixed(2)}`;

function weightText(line: CartLine): string {
  const marker = line.soldByWeight ? "sold by weight" : "";
  const approx = line.weightLb !== null ? `~${line.weightLb} lb` : "";
  const parts = [approx, marker].filter((part) => part !== "");
  return parts.length > 0 ? ` (${parts.join(", ")})` : "";
}

function lineText(line: CartLine): string {
  const weight = weightText(line);
  const unavailable = line.available ? "" : " (unavailable)";
  const who = line.addedBy === "claude" ? "Claude" : "the user";
  return `${line.name} × ${line.quantity}${weight} — ${money(line.lineTotal)}${unavailable} [id ${line.productId}, added by ${who}]`;
}

function savingText(saving: CouponSaving): string {
  const amount = `−${money(saving.amount)}`;
  if (saving.kind === "promotion") return `  promotion: ${saving.text} ${amount}`;
  const state = saving.clipped ? "clipped" : "not clipped yet";
  return `  coupon: ${saving.text} ${amount} (${state} — coupon ${saving.couponId})`;
}

/** One line per item, each followed by its savings, then the site's own totals. */
export function formatCart(cart: Cart): string {
  if (cart.lines.length === 0) return "Your cart is empty.";
  const totals = [
    `Regular ${money(cart.regularTotal)}`,
    `Savings ${money(cart.savings)}`,
    `Estimated ${money(cart.estimatedTotal)}`,
    `With fees ${money(cart.totalWithFees)}`,
  ].join(" · ");
  return [
    ...cart.lines.flatMap((line) => [lineText(line), ...line.savings.map(savingText)]),
    totals,
  ].join("\n");
}
