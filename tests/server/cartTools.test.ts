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
      `Signature SELECT Peanut Butter Chunky - 28 Oz × 1 — $3.49 [id ${PB}, added by you]`,
    );
    expect(result.text).toContain(
      `Dietz & Watson Oven Roasted Homestyle Turkey Breast × 5 (~1.25 lb) — $12.49 [id ${TURKEY}, added by Claude]`,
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
    expect(store.addedAnywhere("555")).toBe(false);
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

describe("add_to_cart", () => {
  it("adds the product, remembers Claude added it, and shows the cart", async () => {
    const { registry, store } = setup();
    const bridge = new FakeBridge({ "cart-add": async () => cartOf("cart-add") });
    const result = await registry.run("add_to_cart", { product_id: "970004172" }, bridge);
    expect(bridge.calls).toEqual([
      { operation: "cart-add", params: { productId: "970004172", quantity: 1 } },
    ]);
    expect(store.has("starmarket", "970004172")).toBe(true);
    expect(result.text).toMatch(/^Added 970004172 × 1\./);
    expect(result.text).toContain("added by Claude");
  });

  it("says nothing about limits when the store kept the quantity", async () => {
    const { registry } = setup();
    const bridge = new FakeBridge({ "cart-add": async () => cartOf("cart-clamped") });
    const result = await registry.run("add_to_cart", { product_id: PB, quantity: 99 }, bridge);
    expect(result.text).not.toContain("limits");
  });

  it("says when the store capped the quantity", async () => {
    const { registry } = setup();
    const bridge = new FakeBridge({ "cart-add": async () => cartOf("cart-clamped") });
    const result = await registry.run("add_to_cart", { product_id: TURKEY, quantity: 30 }, bridge);
    expect(result.text).toContain("The store limits this item to 5; quantity set to 5.");
  });
});

describe("update_cart_item and remove_from_cart", () => {
  it("won't touch an item Claude didn't add unless the user asked", async () => {
    const { registry } = setup();
    const bridge = new FakeBridge();
    for (const [tool, input] of [
      ["update_cart_item", { product_id: PB, quantity: 2 }],
      ["remove_from_cart", { product_id: PB }],
    ] as const) {
      const result = await registry.run(tool, input, bridge);
      expect(result.text).toBe(
        `Claude didn't add ${PB}. If it's in the cart, the user put it there: ask them first, then call again with user_asked: true.`,
      );
    }
    expect(bridge.calls).toEqual([]);
  });

  it("changes a user's item when the user asked", async () => {
    const { registry } = setup();
    const bridge = new FakeBridge({ "cart-update": async () => cartOf("cart-update") });
    const result = await registry.run(
      "update_cart_item",
      { product_id: "970004172", quantity: 2, user_asked: true },
      bridge,
    );
    expect(bridge.calls).toEqual([
      { operation: "cart-update", params: { productId: "970004172", quantity: 2 } },
    ]);
    expect(result.text).toMatch(/^Set 970004172 to 2\./);
  });

  it("removes an item Claude added without asking, and forgets it", async () => {
    const { registry, store } = setup();
    store.add("starmarket", "970004172");
    const bridge = new FakeBridge({ "cart-remove": async () => cartOf("cart-remove") });
    const result = await registry.run("remove_from_cart", { product_id: "970004172" }, bridge);
    expect(bridge.calls).toEqual([
      { operation: "cart-remove", params: { productId: "970004172" } },
    ]);
    expect(store.addedAnywhere("970004172")).toBe(false);
    expect(result.text).toBe("Removed 970004172.\nYour cart is empty.");
  });

  it("rejects quantity 0", async () => {
    const { registry } = setup();
    const result = await registry.run(
      "update_cart_item",
      { product_id: PB, quantity: 0 },
      new FakeBridge(),
    );
    expect(result.text).toMatch(/^Invalid input: /);
  });
});
