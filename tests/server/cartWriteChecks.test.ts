import { describe, expect, it } from "vitest";
import { type Cart, cartFromReply } from "@smsmcp/shared";
import { createToolRegistry } from "../../packages/server/src/tools/createToolRegistry";
import { tempAddedItems } from "../fakes/addedItems";
import { FakeBridge } from "../fakes/FakeBridge";
import { fixture } from "../fakes/fixtures";

const cartOf = (name: string): Cart => cartFromReply(fixture(name).response, "starmarket");
const PB = "104100028";
const READ = { operation: "cart", params: {} };

function setup() {
  const added = tempAddedItems();
  return { ...added, registry: createToolRegistry({ readOnly: false, added: added.store }) };
}

describe("cart writes check the cart first", () => {
  it("says so when the product isn't in the cart, and writes nothing", async () => {
    const { registry } = setup();
    const bridge = new FakeBridge({ cart: async () => cartOf("cart-get") });
    const result = await registry.run(
      "update_cart_item",
      { product_id: "999", quantity: 2 },
      bridge,
    );
    expect(result.text).toBe("999 isn't in your cart.");
    expect(bridge.calls).toEqual([READ]);
  });

  it("refuses a product that is on more than one line", async () => {
    const { registry, store } = setup();
    store.add("starmarket", PB);
    const bridge = new FakeBridge({ cart: async () => cartOf("cart-duplicate-lines") });
    const result = await registry.run("remove_from_cart", { product_id: PB }, bridge);
    expect(result.text).toBe(
      `${PB} is on 2 lines in your cart. Change it on the store's site; Claude only changes items on one line.`,
    );
    expect(bridge.calls).toEqual([READ]);
  });

  it("uses the record for this store only", async () => {
    const { registry, store } = setup();
    store.add("shaws", PB);
    const bridge = new FakeBridge({ cart: async () => cartOf("cart-get") });
    const result = await registry.run("update_cart_item", { product_id: PB, quantity: 2 }, bridge);
    expect(result.text).toBe(
      `The user added ${PB} themselves. Ask them first, then call again with user_asked: true.`,
    );
    expect(bridge.calls).toEqual([READ]);
  });

  it("still refuses a product that isn't in the cart when the user asked", async () => {
    const { registry } = setup();
    const bridge = new FakeBridge({ cart: async () => cartOf("cart-get") });
    const result = await registry.run(
      "update_cart_item",
      { product_id: "999", quantity: 2, user_asked: true },
      bridge,
    );
    expect(result.text).toBe("999 isn't in your cart.");
    expect(bridge.calls).toEqual([READ]);
  });

  it("still refuses a product on more than one line when the user asked", async () => {
    const { registry } = setup();
    const bridge = new FakeBridge({ cart: async () => cartOf("cart-duplicate-lines") });
    const result = await registry.run(
      "remove_from_cart",
      { product_id: PB, user_asked: true },
      bridge,
    );
    expect(result.text).toBe(
      `${PB} is on 2 lines in your cart. Change it on the store's site; Claude only changes items on one line.`,
    );
    expect(bridge.calls).toEqual([READ]);
  });

  it("goes ahead for an item Claude added", async () => {
    const { registry, store } = setup();
    store.add("starmarket", PB);
    const bridge = new FakeBridge({
      cart: async () => cartOf("cart-get"),
      "cart-update": async () => cartOf("cart-update"),
    });
    await registry.run("update_cart_item", { product_id: PB, quantity: 2 }, bridge);
    expect(bridge.calls.map((call) => call.operation)).toEqual(["cart", "cart-update"]);
  });
});
