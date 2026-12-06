import { describe, expect, it } from "vitest";
import { ApiChangedError, type Coupon, type Product } from "@smsmcp/shared";
import { createToolRegistry } from "../../packages/server/src/tools/createToolRegistry";
import { tempAddedItems } from "../fakes/addedItems";
import { FakeBridge } from "../fakes/FakeBridge";

const product = (over: Partial<Product> = {}): Product => ({
  id: "1",
  upc: "0001",
  name: "Cheese",
  size: null,
  price: 3.49,
  regularPrice: 3.99,
  onSale: true,
  promo: null,
  promoEnds: null,
  unitPrice: null,
  soldByWeight: false,
  averageWeightLb: null,
  inStock: true,
  aisle: null,
  maxQuantity: null,
  couponIds: ["c1"],
  ...over,
});

const coupon = (over: Partial<Coupon> = {}): Coupon => ({
  id: "c1",
  name: "Cheese coupon",
  description: "",
  value: "$2.49 each",
  program: "manufacturer",
  clipped: false,
  endsOn: null,
  minQuantity: null,
  productIds: ["1"],
  ...over,
});

describe("estimate_order", () => {
  const registry = createToolRegistry({ readOnly: false, added: tempAddedItems().store });
  const reply = (body: unknown) => new FakeBridge({ "product-coupons": async () => body });
  const changed = new ApiChangedError("product-coupons").userMessage("Star Market/Shaw's");
  const input = { items: [{ product_id: "1", quantity: 2 }] };

  it("asks the store, then estimates", async () => {
    const bridge = reply({ products: [product()], coupons: [coupon()] });
    const result = await registry.run("estimate_order", input, bridge);
    expect(bridge.calls).toEqual([{ operation: "product-coupons", params: { productIds: ["1"] } }]);
    expect(result.text).toContain("4.98");
  });

  it("rejects a reply whose products do not match", async () => {
    const bridge = reply({ products: [{ id: 1 }], coupons: [] });
    const result = await registry.run("estimate_order", input, bridge);
    expect(result.text).toBe(changed);
  });

  it("rejects a reply whose coupons do not match", async () => {
    const bridge = reply({ products: [], coupons: [{ id: 1 }] });
    const result = await registry.run("estimate_order", input, bridge);
    expect(result.text).toBe(changed);
  });

  it("rejects duplicate product ids", async () => {
    const items = [
      { product_id: "1", quantity: 1 },
      { product_id: "1", quantity: 1 },
    ];
    const result = await registry.run("estimate_order", { items }, reply({}));
    expect(result.text).toContain("unique");
  });
});
