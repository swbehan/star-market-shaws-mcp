import { describe, expect, it } from "vitest";
import { estimateOrder } from "../../packages/server/src/tools/estimateOrder";
import { formatEstimate } from "../../packages/server/src/tools/formatEstimate";
import { coupon, order, product } from "../fakes/estimateItems";

describe("formatEstimate", () => {
  it("ends with the closing line", () => {
    const e = estimateOrder(order(), { products: [product()], coupons: [coupon()] });
    const text = formatEstimate({ ...e, missing: ["9"] });
    expect(text).toContain("Cheese");
    expect(text).toContain("9");
    expect(
      text.endsWith(
        "Estimate from current prices and the coupons above. Store-wide promotions (like basket discounts) appear only once items are in the cart; get_cart shows the store's final totals.",
      ),
    ).toBe(true);
  });

  it("says a per-pound line is priced at the average weight", () => {
    const p = product({ soldByWeight: true, averageWeightLb: 1.25 });
    const text = formatEstimate(estimateOrder(order(2), { products: [p], coupons: [] }));
    expect(text).toContain("priced at the average weight, ~2.5 lb");
  });

  it("shows an out-of-stock line without a price, and says it's not in the totals", () => {
    const p = product({ inStock: false });
    const line = formatEstimate(estimateOrder(order(), { products: [p], coupons: [] })).split(
      "\n",
    )[0];
    expect(line).toBe("2 × Cheese: out of stock, not in totals [id 1]");
  });
});
