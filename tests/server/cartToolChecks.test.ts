import { describe, expect, it } from "vitest";
import { type Cart, cartFromReply } from "@smsmcp/shared";
import { createToolRegistry } from "../../packages/server/src/tools/createToolRegistry";
import { tempAddedItems } from "../fakes/addedItems";
import { FakeBridge } from "../fakes/FakeBridge";
import { fixture } from "../fakes/fixtures";

const cartOf = (name: string): Cart => cartFromReply(fixture(name).response, "starmarket");
const PB = "104100028";

function setup(readOnly = false) {
  const added = tempAddedItems();
  return { ...added, registry: createToolRegistry({ readOnly, added: added.store }) };
}

describe("checking what the store did", () => {
  it("doesn't claim or record an add the store didn't make", async () => {
    const { registry, store } = setup();
    const bridge = new FakeBridge({ "cart-add": async () => cartOf("cart-get-empty") });
    const result = await registry.run("add_to_cart", { product_id: "123" }, bridge);
    expect(result.text).toMatch(/^The store didn't add 123\./);
    expect(store.has("starmarket", "123")).toBe(false);
  });

  it("says so when a removed item is still in the cart", async () => {
    const { registry, store } = setup();
    store.add("starmarket", PB);
    const bridge = new FakeBridge({
      cart: async () => cartOf("cart-get"),
      "cart-remove": async () => cartOf("cart-get"),
    });
    const result = await registry.run("remove_from_cart", { product_id: PB }, bridge);
    expect(result.text).toMatch(new RegExp(`^${PB} is still in your cart\\.`));
  });

  it("forgets Claude's items as soon as any cart reply lacks them", async () => {
    const { registry, store } = setup();
    store.add("starmarket", "555");
    const bridge = new FakeBridge({ "cart-add": async () => cartOf("cart-add") });
    await registry.run("add_to_cart", { product_id: "970004172" }, bridge);
    expect(store.has("starmarket", "555")).toBe(false);
    expect(store.has("starmarket", "970004172")).toBe(true);
  });
});
