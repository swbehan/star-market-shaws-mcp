import { describe, expect, it } from "vitest";
import {
  BRIDGE_PORT,
  BridgeRequestSchema,
  BridgeResponseSchema,
  ConnectionInfoSchema,
  ProductSchema,
  type Product,
} from "@smsmcp/shared";

const product: Product = {
  id: "970004172",
  upc: "0061611500002",
  name: "Burger Patties 2 Count",
  size: "8 oz",
  price: 7.49,
  regularPrice: 8.99,
  onSale: true,
  promo: "Club Price",
  promoEnds: "2026-12-10T23:59:00",
  unitPrice: { amount: 14.98, unit: "lb" },
  soldByWeight: false,
  averageWeightLb: null,
  inStock: true,
  aisle: "Aisle 4",
  maxQuantity: 99,
  couponIds: [],
};

describe("ProductSchema", () => {
  it("accepts a product", () => {
    expect(ProductSchema.parse(product)).toEqual(product);
  });

  it("rejects personal fields the extension must never send", () => {
    expect(() => ProductSchema.parse({ ...product, customerId: "x" })).toThrow();
  });
});

describe("ConnectionInfoSchema", () => {
  it("rejects extra fields", () => {
    const info = {
      connected: true,
      banner: "starmarket",
      storeName: "Star Market",
      storeTown: "Boston",
      loggedIn: true,
    };
    expect(ConnectionInfoSchema.parse(info)).toEqual(info);
    expect(() => ConnectionInfoSchema.parse({ ...info, zipCode: "00000" })).toThrow();
  });
});

describe("bridge messages", () => {
  it("accept known operations and reject unknown ones", () => {
    expect(
      BridgeRequestSchema.parse({ id: "1", operation: "search", params: { query: "milk" } })
        .operation,
    ).toBe("search");
    expect(() =>
      BridgeRequestSchema.parse({ id: "1", operation: "checkout", params: {} }),
    ).toThrow();
  });

  it("accept ok and error responses", () => {
    expect(BridgeResponseSchema.parse({ id: "1", ok: true, data: [] }).ok).toBe(true);
    expect(
      BridgeResponseSchema.parse({ id: "1", ok: false, error: { code: "not-connected" } }).ok,
    ).toBe(false);
    expect(() => BridgeResponseSchema.parse({ id: "1", ok: false })).toThrow();
  });

  it("use a fixed local port", () => {
    expect(BRIDGE_PORT).toBe(47823);
  });
});
