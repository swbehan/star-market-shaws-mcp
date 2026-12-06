import { describe, expect, it } from "vitest";
import { type Cart, cartFromReply } from "@smsmcp/shared";
import { createToolRegistry } from "../../packages/server/src/tools/createToolRegistry";
import { tempAddedItems } from "../fakes/addedItems";
import { FakeBridge } from "../fakes/FakeBridge";
import { fixture } from "../fakes/fixtures";

const cartOf = (name: string): Cart => cartFromReply(fixture(name).response, "starmarket");
const PB = "104100028";
const TURKEY = "960129398";

function setup(readOnly = false) {
  const added = tempAddedItems();
  return { ...added, registry: createToolRegistry({ readOnly, added: added.store }) };
}

describe("get_cart", () => {
  it("lists each line, who added it, and the totals", async () => {
    const { registry, store } = setup();
    store.add("starmarket", TURKEY);
    const result = await registry.run(
      "get_cart",
      {},
      new FakeBridge({ cart: async () => cartOf("cart-get") }),
    );
    expect(result.text).toContain(
      `Signature SELECT Peanut Butter Chunky - 28 Oz × 1 — $3.49 [id ${PB}, added by the user]`,
    );
    expect(result.text).toContain(
      `Dietz & Watson Oven Roasted Homestyle Turkey Breast × 5 (~1.25 lb, sold by weight) — $12.49 [id ${TURKEY}, added by Claude]`,
    );
    expect(result.text).toContain(
      "Regular $21.48 · Savings $7.24 · Estimated $14.24 · With fees $18.19",
    );
    const data = result.data as Cart;
    expect(data.lines.map((line) => line.addedBy)).toEqual(["user", "claude"]);
  });

  it("shows coupon and promotion savings under their line", async () => {
    const { registry } = setup();
    const result = await registry.run(
      "get_cart",
      {},
      new FakeBridge({ cart: async () => cartOf("cart-coupons") }),
    );
    expect(result.text).toContain("\n  coupon: $8.09 each −$2.00 (clipped — coupon 95462954)\n");
    expect(result.text).toContain("\n  promotion: 10% Off Basket −$0.81\n");
  });

  it("says when the cart is empty", async () => {
    const { registry } = setup();
    const result = await registry.run(
      "get_cart",
      {},
      new FakeBridge({ cart: async () => cartOf("cart-get-empty") }),
    );
    expect(result.text).toBe("Your cart is empty.");
  });

  it("forgets added items that are no longer in the cart", async () => {
    const { registry, store } = setup();
    store.add("starmarket", "555");
    await registry.run("get_cart", {}, new FakeBridge({ cart: async () => cartOf("cart-get") }));
    expect(store.has("starmarket", "555")).toBe(false);
  });

  it("rejects a cart carrying fields Claude must never see", async () => {
    const { registry } = setup();
    const cart = cartOf("cart-get");
    const leaky = {
      ...cart,
      lines: cart.lines.map((line) => ({ ...line, customerId: "555-000-1111" })),
    };
    const result = await registry.run("get_cart", {}, new FakeBridge({ cart: async () => leaky }));
    expect(result.text).toContain("website changed");
    expect(JSON.stringify(result)).not.toContain("555-000-1111");
  });

  it("rejects a saving carrying a field Claude must never see", async () => {
    const { registry } = setup();
    const cart = cartOf("cart-coupons");
    const leaky = {
      ...cart,
      lines: cart.lines.map((line) => ({
        ...line,
        savings: line.savings.map((saving) => ({ ...saving, clipId: "1000000000001" })),
      })),
    };
    expect(leaky.lines[0]!.savings).toHaveLength(2);
    const result = await registry.run("get_cart", {}, new FakeBridge({ cart: async () => leaky }));
    expect(result.text).toContain("website changed");
    expect(JSON.stringify(result)).not.toContain("1000000000001");
  });
});
