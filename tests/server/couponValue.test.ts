import { describe, expect, it } from "vitest";
import { couponValue } from "../../packages/server/src/tools/couponValue";

describe("couponValue", () => {
  it.each([
    ["$5.00 OFF", { kind: "off", amount: 5 }],
    ["$5 off", { kind: "off", amount: 5 }],
    ["$2.49 each", { kind: "each", price: 2.49 }],
    ["$0.49 per lb.", { kind: "per-lb", price: 0.49 }],
    ["$0.49 per lb", { kind: "per-lb", price: 0.49 }],
    [" $8.09  Each", { kind: "each", price: 8.09 }],
    ["$1.00 off", { kind: "off", amount: 1 }],
  ])("parses %j", (text, expected) => {
    expect(couponValue(text)).toEqual(expected);
  });

  it.each([
    "Earn 4X Points",
    "10% off",
    null,
    "$1.00 off*",
    "$1.00 off Bread",
    "$6.00 REBATE via Venmo or PayPal",
  ])("does not count %j", (text) => {
    expect(couponValue(text)).toBeNull();
  });
});
