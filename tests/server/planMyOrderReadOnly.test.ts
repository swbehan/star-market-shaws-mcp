import { describe, expect, it } from "vitest";
import { PlanMyOrderPrompt } from "../../packages/server/src/prompts/PlanMyOrderPrompt";

const args = { list_or_meal: "tacos", lasts: "two days", household_size: "2" };

describe("PlanMyOrderPrompt in read-only mode", () => {
  const text = new PlanMyOrderPrompt(true).render(args);

  it("never asks for the write tools", () => {
    expect(text).not.toContain("add_to_cart");
    expect(text).not.toContain("clip_coupons");
  });

  it("still plans, checks coupons and estimates", () => {
    for (const tool of ["get_cart", "search_products", "list_coupons", "estimate_order"]) {
      expect(text).toContain(tool);
    }
  });

  it("hands the user a list to add and clip on the site, ending with the breakdown", () => {
    expect(text).toContain("Read-only mode is on");
    expect(text).toContain("coupons to clip on the store's site");
    expect(text.trimEnd().endsWith("End with the breakdown.")).toBe(true);
  });

  it("is unchanged when read-only mode is off", () => {
    expect(new PlanMyOrderPrompt().render(args)).toContain("Call add_to_cart for each item.");
  });
});
