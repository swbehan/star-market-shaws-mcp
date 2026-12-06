import { describe, expect, it } from "vitest";
import { ApiChangedError, NotConnectedError, searchResults } from "@smsmcp/shared";
import { createToolRegistry } from "../../packages/server/src/tools/createToolRegistry";
import { tempAddedItems } from "../fakes/addedItems";
import { FakeBridge } from "../fakes/FakeBridge";
import { fixture } from "../fakes/fixtures";

const registry = createToolRegistry({ readOnly: false, added: tempAddedItems().store });
const products = () => searchResults(fixture("search-bananas").response);

describe("tools", () => {
  it("are exactly these, and only the cart changes write", () => {
    expect(registry.list().map((tool) => [tool.name, tool.writes])).toEqual([
      ["connection_status", false],
      ["search_products", false],
      ["get_product", false],
      ["get_cart", false],
      ["add_to_cart", true],
      ["update_cart_item", true],
      ["remove_from_cart", true],
      ["list_coupons", false],
      ["clip_coupons", true],
      ["estimate_order", false],
    ]);
  });

  it("search_products lists products and returns them as data", async () => {
    const bridge = new FakeBridge({ search: async () => products() });
    const result = await registry.run("search_products", { query: "bananas", limit: 5 }, bridge);
    expect(bridge.calls).toEqual([{ operation: "search", params: { query: "bananas", limit: 5 } }]);
    expect(result.text).toContain("Banana");
    expect(result.text).toContain("$8.99");
    expect(result.data).toHaveLength(5);
  });

  it("search_products says plainly when nothing matched", async () => {
    const bridge = new FakeBridge({ search: async () => [] });
    expect((await registry.run("search_products", { query: "zzqxv" }, bridge)).text).toBe(
      'No products found for "zzqxv".',
    );
  });

  it("rejects replies carrying fields Claude must never see", async () => {
    const leaky = () => products().map((product) => ({ ...product, customerId: "555-000-1111" }));
    const bridge = new FakeBridge({ search: async () => leaky() });
    const result = await registry.run("search_products", { query: "bananas" }, bridge);
    expect(result.text).toContain("website changed");
    expect(JSON.stringify(result)).not.toContain("555-000-1111");
  });

  it("turns store errors into their user message", async () => {
    const bridge = new FakeBridge({
      search: async () => {
        throw new NotConnectedError();
      },
    });
    expect((await registry.run("search_products", { query: "milk" }, bridge)).text).toContain(
      "extension isn't connected",
    );
  });

  it("hides unexpected errors behind a short message", async () => {
    const bridge = new FakeBridge({
      product: async () => {
        throw new TypeError("secret stack detail");
      },
    });
    const result = await registry.run("get_product", { product_id: "1" }, bridge);
    expect(result.text).toBe("Unexpected error.");
  });

  it("reports invalid input", async () => {
    const result = await registry.run("search_products", { query: "" }, new FakeBridge());
    expect(result.text).toMatch(/^Invalid input: /);
  });

  it("get_product returns one product", async () => {
    const [first] = products();
    const bridge = new FakeBridge({ product: async () => first });
    const result = await registry.run("get_product", { product_id: first!.id }, bridge);
    expect(bridge.calls[0]).toEqual({ operation: "product", params: { productId: first!.id } });
    expect(result.data).toEqual(first);
  });

  it("connection_status explains a missing extension without calling it", async () => {
    const bridge = new FakeBridge();
    bridge.connected = false;
    const result = await registry.run("connection_status", {}, bridge);
    expect(result.text).toContain("extension isn't connected");
    expect(bridge.calls).toEqual([]);
  });

  it("connection_status explains a busy port", async () => {
    const bridge = new FakeBridge();
    bridge.bridgeState = "port-taken";
    expect((await registry.run("connection_status", {}, bridge)).text).toContain(
      "Another Claude Code session",
    );
  });

  it("connection_status describes the store and login", async () => {
    const info = {
      connected: true,
      banner: "shaws",
      storeName: "Shaw's",
      storeTown: "Exampletown",
      loggedIn: true,
    };
    const result = await registry.run(
      "connection_status",
      {},
      new FakeBridge({ connection: async () => info }),
    );
    expect(result.text).toBe("Connected to Shaw's (Exampletown store). You're logged in.");
  });

  it("connection_status flags a logged-out browser", async () => {
    const info = {
      connected: true,
      banner: "starmarket",
      storeName: "Star Market",
      storeTown: null,
      loggedIn: false,
    };
    const result = await registry.run(
      "connection_status",
      {},
      new FakeBridge({ connection: async () => info }),
    );
    expect(result.text).toContain("not logged in");
    expect(result.text).toContain("https://www.starmarket.com/");
  });

  it("treats a malformed product as a changed site", async () => {
    const bridge = new FakeBridge({ product: async () => ({ nope: true }) });
    const result = await registry.run("get_product", { product_id: "1" }, bridge);
    expect(result.text).toBe(new ApiChangedError("product").userMessage("Star Market/Shaw's"));
  });
});
