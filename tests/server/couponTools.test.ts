import { describe, expect, it } from "vitest";
import { ApiChangedError, type Coupon, NotLoggedInError } from "@smsmcp/shared";
import { createToolRegistry } from "../../packages/server/src/tools/createToolRegistry";
import { formatCoupon } from "../../packages/server/src/tools/formatCoupon";
import { tempAddedItems } from "../fakes/addedItems";
import { FakeBridge } from "../fakes/FakeBridge";

const registry = createToolRegistry({ readOnly: false, added: tempAddedItems().store });
const coupon: Coupon = {
  id: "66256105",
  name: "Dole Pineapple",
  description: "Save $1.00 on one",
  value: "$1.00 off",
  program: "manufacturer",
  clipped: false,
  endsOn: "2026-12-31",
  minQuantity: 2,
  productIds: ["104100028"],
};

describe("formatCoupon", () => {
  it("shows value, program, state, minimum, end date, products and id", () => {
    expect(formatCoupon(coupon)).toBe(
      "Dole Pineapple: $1.00 off · manufacturer · not clipped · min 2 · ends 2026-12-31 · for 104100028 [coupon 66256105]",
    );
  });

  it("falls back to the description and drops empty parts", () => {
    const plain = {
      ...coupon,
      value: null,
      program: "for-u" as const,
      clipped: true,
      endsOn: null,
      minQuantity: null,
      productIds: [],
    };
    expect(formatCoupon(plain)).toBe(
      "Dole Pineapple: Save $1.00 on one · for U · clipped [coupon 66256105]",
    );
  });
});

describe("list_coupons", () => {
  it("looks up coupons for products", async () => {
    const bridge = new FakeBridge({
      "product-coupons": async () => ({ products: [], coupons: [coupon] }),
    });
    const result = await registry.run("list_coupons", { product_ids: ["104100028"] }, bridge);
    expect(bridge.calls).toEqual([
      { operation: "product-coupons", params: { productIds: ["104100028"] } },
    ]);
    expect(result.text).toContain("[coupon 66256105]");
    expect(result.data).toEqual([coupon]);
  });

  it("searches coupons by query", async () => {
    const bridge = new FakeBridge({ coupons: async () => [coupon] });
    const result = await registry.run("list_coupons", { query: "dole" }, bridge);
    expect(bridge.calls).toEqual([{ operation: "coupons", params: { query: "dole" } }]);
    expect(result.text).toContain("Dole Pineapple");
  });

  it("wants exactly one of product_ids and query", async () => {
    const bridge = new FakeBridge();
    const both = await registry.run("list_coupons", { product_ids: ["1"], query: "x" }, bridge);
    const neither = await registry.run("list_coupons", {}, bridge);
    expect(both.text).toContain("exactly one");
    expect(neither.text).toContain("exactly one");
    expect(bridge.calls).toEqual([]);
  });

  it("says plainly when nothing matched", async () => {
    const bridge = new FakeBridge({ coupons: async () => [] });
    const result = await registry.run("list_coupons", { query: "zzz" }, bridge);
    expect(result.text).toBe('No coupons found for "zzz".');
  });

  it("says plainly when products have no coupons", async () => {
    const bridge = new FakeBridge({
      "product-coupons": async () => ({ products: [], coupons: [] }),
    });
    const result = await registry.run("list_coupons", { product_ids: ["1", "2"] }, bridge);
    expect(result.text).toBe("No coupons found for products 1, 2.");
  });

  it("treats a malformed reply as a changed site", async () => {
    const bridge = new FakeBridge({ coupons: async () => [{ ...coupon, clipId: "x" }] });
    const result = await registry.run("list_coupons", { query: "dole" }, bridge);
    expect(result.text).toBe(new ApiChangedError("coupons").userMessage("Star Market/Shaw's"));
  });
});

describe("clip_coupons", () => {
  it("describes each outcome", async () => {
    const bridge = new FakeBridge({
      clip: async () => [
        { couponId: "66256105", outcome: "clipped" },
        { couponId: "2", outcome: "already-clipped" },
        { couponId: "123", outcome: "refused", reason: "expired" },
        { couponId: "456", outcome: "not-in-cart" },
      ],
    });
    const result = await registry.run(
      "clip_coupons",
      { coupon_ids: ["66256105", "2", "123", "456"] },
      bridge,
    );
    expect(bridge.calls).toEqual([
      { operation: "clip", params: { couponIds: ["66256105", "2", "123", "456"] } },
    ]);
    expect(result.text).toBe(
      [
        "Clipped 66256105",
        "2 was already clipped",
        "The store refused 123: expired",
        "456 isn't linked to anything in the cart; add the item first",
      ].join("\n"),
    );
  });

  it("treats an unknown reply field as a changed site", async () => {
    const bridge = new FakeBridge({
      clip: async () => [{ couponId: "1", outcome: "clipped", clipId: "secret" }],
    });
    const result = await registry.run("clip_coupons", { coupon_ids: ["1"] }, bridge);
    expect(result.text).toBe(new ApiChangedError("clip").userMessage("Star Market/Shaw's"));
  });

  it("warns that some coupons may be clipped when the call fails partway", async () => {
    const bridge = new FakeBridge({
      clip: async () => {
        throw new NotLoggedInError("https://www.starmarket.com/");
      },
    });
    const result = await registry.run("clip_coupons", { coupon_ids: ["1"] }, bridge);
    expect(result.text).toBe(
      `${new NotLoggedInError("https://www.starmarket.com/").userMessage("Star Market/Shaw's")} Some of these coupons may already be clipped; check with list_coupons before trying again.`,
    );
  });

  it("refuses a coupon id that isn't a number, before asking the store", async () => {
    const bridge = new FakeBridge();
    const result = await registry.run("clip_coupons", { coupon_ids: ["12", "abc"] }, bridge);
    expect(bridge.calls).toEqual([]);
    expect(result.text).toContain("coupon ids are numbers");
    expect(result.text).not.toContain("may already be clipped");
  });

  it("refuses repeated coupon ids, before asking the store", async () => {
    const bridge = new FakeBridge();
    const result = await registry.run("clip_coupons", { coupon_ids: ["12", "12"] }, bridge);
    expect(bridge.calls).toEqual([]);
    expect(result.text).toContain("coupon ids must be unique");
    expect(result.text).not.toContain("may already be clipped");
  });

  it("limits one call to 10 coupons", async () => {
    const bridge = new FakeBridge();
    const ids = Array.from({ length: 11 }, (_, i) => String(i + 1));
    await registry.run("clip_coupons", { coupon_ids: ids }, bridge);
    expect(bridge.calls).toEqual([]);
  });
});
