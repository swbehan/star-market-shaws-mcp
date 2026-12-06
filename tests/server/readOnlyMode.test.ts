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

describe("read-only mode", () => {
  it("refuses every cart change before reaching the browser", async () => {
    const { registry } = setup(true);
    const bridge = new FakeBridge();
    for (const [tool, input] of [
      ["add_to_cart", { product_id: PB }],
      ["update_cart_item", { product_id: PB, quantity: 2, user_asked: true }],
      ["remove_from_cart", { product_id: PB, user_asked: true }],
      ["clip_coupons", { coupon_ids: ["66256105"] }],
    ] as const) {
      expect((await registry.run(tool, input, bridge)).text).toBe(
        "Read-only mode is on (STORE_MCP_READ_ONLY=1), so Claude can't change the cart or clip coupons. Ask the user to turn it off if they want Claude to do that.",
      );
    }
    expect(bridge.calls).toEqual([]);
  });

  it("doesn't offer the write tools to Claude", () => {
    const names = setup(true)
      .registry.list()
      .map((tool) => tool.name);
    expect(names).toEqual([
      "connection_status",
      "search_products",
      "get_product",
      "get_cart",
      "list_coupons",
      "estimate_order",
    ]);
    expect(setup(false).registry.list().length).toBe(10);
  });

  it("says so in connection_status", async () => {
    const info = {
      connected: true,
      banner: "starmarket",
      storeName: "Star Market",
      storeTown: null,
      loggedIn: true,
    };
    const result = await setup(true).registry.run(
      "connection_status",
      {},
      new FakeBridge({ connection: async () => info }),
    );
    expect(result.text).toBe(
      "Connected to Star Market. You're logged in. Read-only mode is on (STORE_MCP_READ_ONLY=1 or true): Claude can search, read the cart, list coupons and estimate an order, but can't change the cart or clip coupons.",
    );
  });

  it("still lists coupons", async () => {
    const { registry } = setup(true);
    const result = await registry.run(
      "list_coupons",
      { query: "dole" },
      new FakeBridge({ coupons: async () => [] }),
    );
    expect(result.text).toBe('No coupons found for "dole".');
  });

  it("still reads the cart", async () => {
    const { registry } = setup(true);
    const result = await registry.run(
      "get_cart",
      {},
      new FakeBridge({ cart: async () => cartOf("cart-get") }),
    );
    expect(result.text).toContain("Regular $21.48");
  });
});
