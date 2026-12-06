import { describe, expect, it } from "vitest";
import { type Cart, cartFromReply } from "@smsmcp/shared";
import { createToolRegistry } from "../../packages/server/src/tools/createToolRegistry";
import { tempAddedItems } from "../fakes/addedItems";
import { FakeBridge } from "../fakes/FakeBridge";
import { fixture } from "../fakes/fixtures";

const cartOf = (name: string): Cart => cartFromReply(fixture(name).response, "starmarket");
const PB = "104100028";
const READ = { operation: "cart", params: {} };
const TURKEY = "960129398";

function setup(readOnly = false) {
  const added = tempAddedItems();
  return { ...added, registry: createToolRegistry({ readOnly, added: added.store }) };
}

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
    const bridge = new FakeBridge({ cart: async () => cartOf("cart-get") });
    for (const [tool, input] of [
      ["update_cart_item", { product_id: PB, quantity: 2 }],
      ["remove_from_cart", { product_id: PB }],
    ] as const) {
      const result = await registry.run(tool, input, bridge);
      expect(result.text).toBe(
        `The user added ${PB} themselves. Ask them first, then call again with user_asked: true.`,
      );
    }
    expect(bridge.calls).toEqual([READ, READ]);
  });

  it("changes a user's item when the user asked", async () => {
    const { registry } = setup();
    const bridge = new FakeBridge({
      cart: async () => cartOf("cart-add"),
      "cart-update": async () => cartOf("cart-update"),
    });
    const result = await registry.run(
      "update_cart_item",
      { product_id: "970004172", quantity: 2, user_asked: true },
      bridge,
    );
    expect(bridge.calls).toEqual([
      READ,
      { operation: "cart-update", params: { productId: "970004172", quantity: 2 } },
    ]);
    expect(result.text).toMatch(/^Set 970004172 to 2\./);
  });

  it("removes an item Claude added without asking, and forgets it", async () => {
    const { registry, store } = setup();
    store.add("starmarket", "970004172");
    const bridge = new FakeBridge({
      cart: async () => cartOf("cart-add"),
      "cart-remove": async () => cartOf("cart-remove"),
    });
    const result = await registry.run("remove_from_cart", { product_id: "970004172" }, bridge);
    expect(bridge.calls).toEqual([
      READ,
      { operation: "cart-remove", params: { productId: "970004172" } },
    ]);
    expect(store.has("starmarket", "970004172")).toBe(false);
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
