import { describe, expect, it } from "vitest";
import { PlanMyOrderPrompt } from "../../packages/server/src/prompts/PlanMyOrderPrompt";

const args = { list_or_meal: "tacos and pasta", lasts: "one week", household_size: "3" };
const prompt = new PlanMyOrderPrompt();

describe("PlanMyOrderPrompt", () => {
  it("is named plan_my_order with budget optional", () => {
    expect(prompt.name).toBe("plan_my_order");
    expect(Object.keys(prompt.args)).toEqual(["list_or_meal", "lasts", "household_size", "budget"]);
  });

  it("includes the arguments", () => {
    const text = prompt.render({ ...args, budget: "$120" });
    for (const value of ["tacos and pasta", "one week", "3", "$120"]) {
      expect(text).toContain(value);
    }
  });

  it("names every tool in order", () => {
    const text = prompt.render(args);
    const tools = [
      "get_cart",
      "search_products",
      "list_coupons",
      "estimate_order",
      "add_to_cart",
      "clip_coupons",
    ];
    const positions = tools.map((tool) =>
      text.indexOf(tool, text.indexOf("Follow these steps in order.")),
    );
    expect(positions.every((p) => p >= 0)).toBe(true);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(text.lastIndexOf("get_cart")).toBeGreaterThan(text.indexOf("clip_coupons"));
  });

  it("tells Claude to wait and that it never checks out", () => {
    const text = prompt.render(args);
    expect(text).toContain("wait for the user's yes");
    expect(text).toContain("never checks out");
    expect(text).toContain("connection_status");
  });

  it("waits for the yes after estimating and before adding", () => {
    const text = prompt.render(args);
    const wait = text.indexOf("wait for the user's yes");
    expect(wait).toBeGreaterThan(text.indexOf("Call estimate_order"));
    expect(wait).toBeLessThan(text.indexOf("Call add_to_cart for each"));
    expect(text).toContain("Do not call add_to_cart or clip_coupons before then.");
  });

  it("omits the budget line when no budget is given", () => {
    expect(prompt.render(args)).not.toContain("Budget:");
    expect(prompt.render({ ...args, budget: "$120" })).toContain("Budget: $120");
  });
});
