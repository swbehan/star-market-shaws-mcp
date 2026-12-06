import { describe, expect, it } from "vitest";
import { estimateOrder } from "../../packages/server/src/tools/estimateOrder";
import { coupon, order, product } from "../fakes/estimateItems";

describe("estimateOrder", () => {
  it("totals regular, member savings and coupon savings", () => {
    const e = estimateOrder(order(), { products: [product()], coupons: [coupon()] });
    expect(e.lines[0]?.coupon).toEqual({ id: "c1", saving: 2 });
    expect(e).toMatchObject({
      regularTotal: 7.98,
      memberSavings: 1,
      couponSavings: 2,
      estimatedTotal: 4.98,
    });
  });

  it("does not count an OFF coupon below its minimum quantity", () => {
    const c = coupon({ value: "$5.00 OFF", minQuantity: 3 });
    const e = estimateOrder(order(), { products: [product()], coupons: [c] });
    expect(e.lines[0]?.coupon).toBeNull();
    expect(e.lines[0]?.notCounted).toEqual([{ id: "c1", why: "needs 3" }]);
    expect(e.couponSavings).toBe(0);
  });

  it("does not count an each coupon below its minimum quantity", () => {
    const c = coupon({ minQuantity: 3 });
    const e = estimateOrder(order(), { products: [product()], coupons: [c] });
    expect(e.lines[0]?.coupon).toBeNull();
    expect(e.lines[0]?.notCounted).toEqual([{ id: "c1", why: "needs 3" }]);
  });

  it("caps an OFF coupon at the line's member price", () => {
    const c = coupon({ value: "$5.00 OFF" });
    const e = estimateOrder(order(1), { products: [product()], coupons: [c] });
    expect(e.lines[0]?.coupon).toEqual({ id: "c1", saving: 3.49 });
    expect(e.estimatedTotal).toBe(0);
  });

  it("explains a coupon that saves nothing at this price", () => {
    const c = coupon({ value: "$3.99 each" });
    const e = estimateOrder(order(), { products: [product()], coupons: [c] });
    expect(e.lines[0]?.coupon).toBeNull();
    expect(e.lines[0]?.notCounted).toEqual([{ id: "c1", why: "no saving at this price" }]);
  });

  it("counts only the bigger of two coupons", () => {
    const p = product({ couponIds: ["c1", "c2"] });
    const small = coupon({ id: "c1", value: "$1.00 off" });
    const big = coupon({ id: "c2", value: "$3.00 off" });
    const e = estimateOrder(order(), { products: [p], coupons: [small, big] });
    expect(e.lines[0]?.coupon).toEqual({ id: "c2", saving: 3 });
    expect(e.lines[0]?.notCounted).toEqual([{ id: "c1", why: "one coupon per item" }]);
  });

  it("limits coupons to the given ids", () => {
    const p = product({ couponIds: ["c1", "c2"] });
    const big = coupon({ id: "c2", value: "$3.00 off" });
    const e = estimateOrder(order(), { products: [p], coupons: [coupon(), big] }, ["c1"]);
    expect(e.lines[0]?.coupon).toEqual({ id: "c1", saving: 2 });
    expect(e.lines[0]?.notCounted).toEqual([]);
  });

  it("lists unknown ids as missing and totals the rest", () => {
    const items = [...order(), { productId: "9", quantity: 1 }];
    const e = estimateOrder(items, { products: [product()], coupons: [] });
    expect(e.missing).toEqual(["9"]);
    expect(e.lines).toHaveLength(1);
    expect(e.estimatedTotal).toBe(6.98);
  });

  it("leaves an out-of-stock product out of the totals", () => {
    const e = estimateOrder(order(), { products: [product({ inStock: false })], coupons: [] });
    expect(e.lines[0]?.note).toBe("out of stock");
    expect(e.regularTotal).toBe(0);
    expect(e.estimatedTotal).toBe(0);
  });

  it("does not count a per-lb coupon on a product not sold by weight", () => {
    const c = coupon({ value: "$0.49 per lb." });
    const e = estimateOrder(order(), { products: [product()], coupons: [c] });
    expect(e.lines[0]?.coupon).toBeNull();
    expect(e.lines[0]?.notCounted[0]?.id).toBe("c1");
  });

  it("counts a per-lb coupon on a product sold by the pound", () => {
    const p = product({
      price: 2,
      regularPrice: null,
      soldByWeight: true,
      averageWeightLb: 2,
      unitPrice: { amount: 1, unit: "lb" },
    });
    const c = coupon({ value: "$0.50 per lb." });
    const e = estimateOrder(order(1), { products: [p], coupons: [c] });
    expect(e.lines[0]?.coupon).toEqual({ id: "c1", saving: 1 });
    expect(e.lines[0]?.estimatedWeightLb).toBe(2);
    expect(e.lines[0]?.note).toBeNull();
  });

  it("has no estimated weight on an item sold by the piece", () => {
    const e = estimateOrder(order(), { products: [product()], coupons: [] });
    expect(e.lines[0]?.estimatedWeightLb).toBeNull();
  });

  it("does not count a coupon text it cannot read", () => {
    const e = estimateOrder(order(), {
      products: [product()],
      coupons: [coupon({ value: "Earn 4X Points" })],
    });
    expect(e.lines[0]?.coupon).toBeNull();
    expect(e.lines[0]?.notCounted).toHaveLength(1);
  });
});
