import type { Coupon } from "../domain/Coupon";

const PROGRAMS = { MF: "manufacturer", SC: "store", PD: "for-u" } as const;

/** The coupon program for a site program code, or null for codes that are not coupons (such as promotions). */
export function couponProgram(pgm: unknown): Coupon["program"] | null {
  if (typeof pgm !== "string" || !Object.hasOwn(PROGRAMS, pgm)) return null;
  return PROGRAMS[pgm as keyof typeof PROGRAMS];
}

export function sitePgm(program: Coupon["program"]): "MF" | "SC" | "PD" {
  const entry = Object.entries(PROGRAMS).find(([, name]) => name === program);
  return entry![0] as "MF" | "SC" | "PD";
}
