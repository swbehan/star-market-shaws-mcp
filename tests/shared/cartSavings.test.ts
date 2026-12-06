import { describe, expect, it } from "vitest";
import { ApiChangedError, cartFromReply } from "@smsmcp/shared";
import { fixture } from "../fakes/fixtures";

const reply = (name: string) => fixture(name).response as Record<string, unknown>;

describe("cartFromReply savings", () => {
  const lineSavings = (name: string) => cartFromReply(reply(name), "starmarket").lines[0]?.savings;

  it("reads a clipped coupon and a promotion on a line", () => {
    expect(lineSavings("cart-coupons")).toEqual([
      { couponId: "95462954", kind: "coupon", text: "$8.09 each", amount: 2, clipped: true },
      {
        couponId: "44080668",
        kind: "promotion",
        text: "10% Off Basket",
        amount: 0.81,
        clipped: false,
      },
    ]);
  });

  it("never carries a clip id", () => {
    const text = JSON.stringify(cartFromReply(reply("cart-coupons"), "starmarket"));
    expect(text).not.toContain("1000000000001");
    expect(text).not.toContain("clipId");
  });

  it("reads an unavailable line that has no total", () => {
    const line = cartFromReply(reply("cart-coupons"), "starmarket").lines[1];
    expect(line).toMatchObject({ available: false, lineTotal: 0, savings: [] });
  });

  it("has no savings on an unclipped cart or a reply without them", () => {
    expect(lineSavings("cart-coupon-unclipped")).toEqual([]);
    const raw = reply("cart-get") as { carts: { cartItemsList: Record<string, unknown>[] }[] };
    const items = raw.carts[0]!.cartItemsList.map(({ savings: _gone, ...rest }) => rest);
    const older = { ...raw, carts: [{ cartItemsList: items }] };
    expect(cartFromReply(older, "starmarket").lines[0]?.savings).toEqual([]);
  });

  it("is clipped on a real clip id and blanks text that may hold account data", () => {
    const raw = reply("cart-coupons") as { carts: { cartItemsList: Record<string, unknown>[] }[] };
    const item = raw.carts[0]!.cartItemsList[0]!;
    const saving = {
      offerId: "1",
      programCode: "PD",
      displayOfferTxt: "Member 55512345678",
      discountAmount: 1,
      isClippable: true,
      clipIds: ["Once Per Offer", "1000000000001"],
    };
    const changed = { ...raw, carts: [{ cartItemsList: [{ ...item, savings: [saving] }] }] };
    expect(cartFromReply(changed, "starmarket").lines[0]?.savings).toEqual([
      { couponId: "1", kind: "coupon", text: "", amount: 1, clipped: true },
    ]);
  });

  const savingsOf = (saving: Record<string, unknown>) => {
    const raw = reply("cart-coupons") as { carts: { cartItemsList: Record<string, unknown>[] }[] };
    const item = raw.carts[0]!.cartItemsList[0]!;
    const changed = { ...raw, carts: [{ cartItemsList: [{ ...item, savings: [saving] }] }] };
    return cartFromReply(changed, "starmarket").lines[0]?.savings[0];
  };
  const base = { offerId: "1", programCode: "MF", discountAmount: 1 };

  it("calls a saving a coupon only when its program is a coupon's and it can be clipped", () => {
    expect(savingsOf({ ...base, isClippable: true })?.kind).toBe("coupon");
    expect(savingsOf({ ...base, isClippable: false })?.kind).toBe("promotion");
    expect(savingsOf(base)?.kind).toBe("promotion");
    expect(savingsOf({ ...base, programCode: "SPD", isClippable: true })?.kind).toBe("promotion");
  });

  it("is clipped only with a real clip id, not a usage limit", () => {
    const clipped = (clipIds: string[]) =>
      savingsOf({ ...base, isClippable: true, clipIds })?.clipped;
    expect(clipped(["Once Per Transaction"])).toBe(false);
    expect(clipped(["No Limit"])).toBe(false);
    expect(clipped(["Once Per Offer"])).toBe(false);
    expect(clipped(["Once Per Transaction", "1000000000001"])).toBe(true);
  });

  const withItem = (change: Record<string, unknown>, drop: string[] = []) => {
    const raw = reply("cart-coupons") as { carts: { cartItemsList: Record<string, unknown>[] }[] };
    const item: Record<string, unknown> = { ...raw.carts[0]!.cartItemsList[0], ...change };
    for (const key of drop) delete item[key];
    return { ...raw, carts: [{ cartItemsList: [item] }] };
  };

  it("names the operation when a saving is unreadable", () => {
    const bad = withItem({ savings: [{ offerId: "1", discountAmount: "abc" }] });
    expect(() => cartFromReply(bad, "starmarket", "cart-add")).toThrow(
      new ApiChangedError("cart-add"),
    );
  });

  it("refuses an available line with no total", () => {
    const bad = withItem({}, ["totalPrice"]);
    expect(() => cartFromReply(bad, "starmarket", "cart-add")).toThrow(
      new ApiChangedError("cart-add"),
    );
  });
});
