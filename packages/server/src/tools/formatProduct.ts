import type { Product } from "@smsmcp/shared";

const money = (amount: number) => `$${amount.toFixed(2)}`;

function priceText(product: Product): string {
  const regular =
    product.onSale && product.regularPrice !== null
      ? ` (regular ${money(product.regularPrice)})`
      : "";
  const unit = product.unitPrice
    ? `, ${money(product.unitPrice.amount)}/${product.unitPrice.unit}`
    : "";
  return `${money(product.price)}${regular}${unit}`;
}

/** One line per product, with what matters for choosing: price, unit price, size, stock, coupons. */
export function formatProduct(product: Product): string {
  const parts = [`${product.name} — ${priceText(product)}`];
  if (product.size) parts.push(product.size);
  if (product.soldByWeight) parts.push("sold by weight");
  if (!product.inStock) parts.push("OUT OF STOCK");
  if (product.couponIds.length > 0) parts.push(`${product.couponIds.length} coupon(s)`);
  return `${parts.join(" · ")} [id ${product.id}]`;
}
