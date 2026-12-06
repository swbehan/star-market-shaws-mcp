import type { Estimate, EstimateLine } from "./estimateOrder";

const money = (amount: number) => `$${amount.toFixed(2)}`;

const CLOSING =
  "Estimate from current prices and the coupons above. Store-wide promotions (like basket discounts) appear only once items are in the cart; get_cart shows the store's final totals.";

function lineText(line: EstimateLine): string {
  const item = `${line.quantity} × ${line.name}`;
  if (line.note) return `${item}: ${line.note}, not in totals [id ${line.productId}]`;
  const parts = [`${item}: ${money(line.member)}`];
  if (line.estimatedWeightLb !== null)
    parts.push(`priced at the average weight, ~${line.estimatedWeightLb} lb`);
  if (line.regular !== line.member) parts.push(`regular ${money(line.regular)}`);
  if (line.coupon) parts.push(`coupon ${line.coupon.id} saves ${money(line.coupon.saving)}`);
  for (const skipped of line.notCounted)
    parts.push(`coupon ${skipped.id} not counted: ${skipped.why}`);
  return `${parts.join(" · ")} [id ${line.productId}]`;
}

/** The breakdown Claude shows before the user approves adding anything. */
export function formatEstimate(estimate: Estimate): string {
  const lines = estimate.lines.map(lineText);
  if (estimate.missing.length > 0) {
    lines.push(`Not found at this store: ${estimate.missing.join(", ")}`);
  }
  lines.push(
    `Regular total: ${money(estimate.regularTotal)}`,
    `Member savings: ${money(estimate.memberSavings)}`,
    `Coupon savings: ${money(estimate.couponSavings)}`,
    `Estimated total: ${money(estimate.estimatedTotal)}`,
    CLOSING,
  );
  return lines.join("\n");
}
