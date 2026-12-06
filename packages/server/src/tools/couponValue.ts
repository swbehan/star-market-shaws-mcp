export type CouponValue =
  | { kind: "off"; amount: number }
  | { kind: "each"; price: number }
  | { kind: "per-lb"; price: number };

/** Only the exact forms below count; anything with extra text (fine print, conditions) does not. */
export function couponValue(text: string | null): CouponValue | null {
  if (text === null) return null;
  const clean = text.trim().replace(/\s+/g, " ");
  const off = /^\$(\d+(?:\.\d{2})?) off$/i.exec(clean);
  if (off?.[1]) return { kind: "off", amount: Number(off[1]) };
  const each = /^\$(\d+\.\d{2}) each$/i.exec(clean);
  if (each?.[1]) return { kind: "each", price: Number(each[1]) };
  const perLb = /^\$(\d+\.\d{2}) per lb\.?$/i.exec(clean);
  if (perLb?.[1]) return { kind: "per-lb", price: Number(perLb[1]) };
  return null;
}
