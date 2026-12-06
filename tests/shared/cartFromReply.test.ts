import { describe, expect, it } from "vitest";
import {
  ApiChangedError,
  CartRejectedError,
  CartSchema,
  cartEntries,
  cartFromReply,
} from "@smsmcp/shared";
import { fixture } from "../fakes/fixtures";

const reply = (name: string) => fixture(name).response as Record<string, unknown>;

describe("cartFromReply", () => {
  it("reads a line and the totals", () => {
    const cart = cartFromReply(reply("cart-add"), "starmarket");
    expect(cart.lines).toEqual([
      {
        productId: "970004172",
        upc: "0081669702101",
        name: "Impossible Foods Made From Plants Burger Patties 2 Count - 8 Oz",
        quantity: 1,
        price: 7.49,
        regularPrice: 7.49,
        lineTotal: 7.49,
        soldByWeight: false,
        weightLb: null,
        available: true,
        savings: [
          {
            couponId: "46150905",
            kind: "promotion",
            text: "5% Off Basket",
            amount: 0.38,
            clipped: false,
          },
          {
            couponId: "75008347",
            kind: "promotion",
            text: "Associate Discount",
            amount: 0.36,
            clipped: false,
          },
        ],
      },
    ]);
    expect(cart).toMatchObject({
      banner: "starmarket",
      regularTotal: 7.49,
      estimatedTotal: 6.75,
      savings: 0.74,
      totalWithFees: 10.7,
    });
  });

  it("reads an empty cart", () => {
    expect(cartFromReply(reply("cart-get-empty"), "shaws")).toEqual({
      banner: "shaws",
      lines: [],
      regularTotal: 0,
      estimatedTotal: 0,
      savings: 0,
      totalWithFees: 0,
    });
  });

  it("marks per-pound lines and gives their estimated weight", () => {
    const [perItem, perPound] = cartFromReply(reply("cart-get"), "starmarket").lines;
    expect(perItem).toMatchObject({ productId: "104100028", soldByWeight: false, weightLb: null });
    expect(perPound).toMatchObject({
      productId: "960129398",
      quantity: 5,
      soldByWeight: true,
      weightLb: 1.25,
      lineTotal: 12.49,
    });
  });

  it("lists lines from every site cart", () => {
    const raw = reply("cart-add") as { carts: Record<string, unknown>[] };
    const wine = { ...raw.carts[0], cartCategory: "1P_Wine" };
    const cart = cartFromReply({ ...raw, carts: [...raw.carts, wine] }, "starmarket");
    expect(cart.lines).toHaveLength(2);
  });

  it("carries nothing about the account", () => {
    for (const name of ["cart-add", "cart-get", "cart-update", "cart-clamped", "cart-get-empty"]) {
      const cart = cartFromReply(reply(name), "starmarket");
      expect(CartSchema.parse(cart)).toEqual(cart);
      const text = JSON.stringify(cart);
      for (const word of ["<redacted>", "customerId", "memberId", "uuid", "zipCode", "cartId"])
        expect(text).not.toContain(word);
    }
  });

  it("refuses a reply it doesn't understand", () => {
    expect(() => cartFromReply({}, "starmarket")).toThrow(ApiChangedError);
    expect(() => cartFromReply({ multiCartSummary: {}, carts: [] }, "starmarket")).toThrow(
      ApiChangedError,
    );
  });

  it("passes on the store's reason when it lists errors", () => {
    const refused = { ...reply("cart-get-empty"), errors: [{ message: "Item not available" }] };
    expect(() => cartFromReply(refused, "starmarket")).toThrow(
      new CartRejectedError("Item not available"),
    );
  });

  it("passes on a refusal that comes without a cart", () => {
    expect(() =>
      cartFromReply({ errors: [{ message: "Item not available" }] }, "starmarket"),
    ).toThrow(new CartRejectedError("Item not available"));
  });

  it.each([
    "Cart not found for customer 555-000-1111",
    "No cart for someone@example.com",
    "Bad token eyJfake.token.value",
  ])("never passes on a reason that may hold account data: %s", (message) => {
    const refused = { ...reply("cart-get-empty"), errors: [{ message }] };
    expect(() => cartFromReply(refused, "starmarket")).toThrow(
      new CartRejectedError("no reason given"),
    );
  });

  it("says so when the store lists errors without a reason", () => {
    const refused = { ...reply("cart-get-empty"), errors: [{ code: 7 }] };
    expect(() => cartFromReply(refused, "starmarket")).toThrow(
      new CartRejectedError("no reason given"),
    );
  });
});

describe("cartEntries", () => {
  it("gives the line ids write calls need", () => {
    expect(cartEntries(reply("cart-update"))).toEqual([
      { productId: "970004172", entryId: 1, quantity: 2 },
    ]);
  });

  it("refuses a reply it doesn't understand", () => {
    expect(() => cartEntries({ carts: "x" })).toThrow(ApiChangedError);
  });
});
