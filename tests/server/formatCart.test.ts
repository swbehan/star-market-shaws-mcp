import { describe, expect, it } from "vitest";
import type { Cart, CartLine } from "@smsmcp/shared";
import { formatCart } from "../../packages/server/src/tools/formatCart";

const line = (over: Partial<CartLine>): CartLine => ({
  productId: "1",
  upc: "0001",
  name: "Bananas",
  quantity: 3,
  price: 1,
  regularPrice: 1,
  lineTotal: 2.5,
  available: true,
  soldByWeight: false,
  weightLb: null,
  savings: [],
  addedBy: "user",
  ...over,
});

const cartOf = (l: CartLine): Cart => ({
  banner: "starmarket",
  lines: [l],
  regularTotal: 1,
  savings: 0,
  estimatedTotal: 1,
  totalWithFees: 1,
});

describe("formatCart weight marker", () => {
  it("says sold by weight when the weight is unknown", () => {
    const text = formatCart(cartOf(line({ soldByWeight: true })));
    expect(text).toContain("Bananas × 3 (sold by weight) —");
  });

  it("gives the weight and the marker together", () => {
    const text = formatCart(cartOf(line({ soldByWeight: true, weightLb: 2.5 })));
    expect(text).toContain("Bananas × 3 (~2.5 lb, sold by weight) —");
  });

  it("keeps the plain weight for lines not sold by weight", () => {
    const text = formatCart(cartOf(line({ weightLb: 2.5 })));
    expect(text).toContain("Bananas × 3 (~2.5 lb) —");
  });
});
