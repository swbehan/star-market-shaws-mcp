import { describe, expect, it } from "vitest";
import { ApiChangedError, ProductSchema, searchResults } from "@smsmcp/shared";
import { fixture } from "../fakes/fixtures";

const bananas = fixture("search-bananas").response;

describe("searchResults", () => {
  it("turns a search reply into products with prices", () => {
    const products = searchResults(bananas);
    expect(products).toHaveLength(5);
    expect(products[0]).toMatchObject({
      id: expect.any(String),
      name: expect.stringContaining("Smoothie"),
      price: 8.99,
      regularPrice: 9.99,
      onSale: true,
      unitPrice: { amount: 4.28, unit: "lb" },
      size: "33.6 oz",
      inStock: true,
    });
    for (const product of products) ProductSchema.parse(product);
  });

  it("returns an empty list when nothing matched", () => {
    expect(searchResults(fixture("search-empty").response)).toEqual([]);
  });

  it("treats a search error reply as a changed site", () => {
    const failed = {
      appCode: "200",
      primaryProducts: { appCode: "400", appMsg: "Search encountered a problem" },
    };
    expect(() => searchResults(failed)).toThrow(ApiChangedError);
  });

  it("treats an unrecognisable reply as a changed site", () => {
    expect(() => searchResults({ nothing: true })).toThrow(ApiChangedError);
  });

  it("marks weighed items and keeps their average weight", () => {
    const beef = searchResults(fixture("search-ground-beef").response);
    const perPound = beef.filter((product) => product.soldByWeight);
    expect(perPound.length).toBeGreaterThan(0);
    expect(
      perPound.every((product) => product.averageWeightLb !== null && product.averageWeightLb > 0),
    ).toBe(true);
    const banana = searchResults(bananas).find((product) => product.name === "Banana");
    expect(banana?.soldByWeight).toBe(true);
  });

  it("links coupons to products by UPC", () => {
    const banana = (
      bananas as { primaryProducts: { response: { docs: { upc: string; name: string }[] } } }
    ).primaryProducts.response.docs.find((doc) => doc.name === "Banana");
    const offers = (fixture("search-offers-data").response as { upcs: Record<string, unknown> })
      .upcs;
    const withOffers = { ...(bananas as object), offersData: { upcs: offers } };
    const product = searchResults(withOffers).find((p) => p.upc === banana?.upc);
    expect(product?.couponIds.length).toBeGreaterThan(0);
  });
});
