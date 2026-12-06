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

/** The site's epoch-millisecond end date as YYYY-MM-DD (UTC), or null when absent or unreadable. */
export function dateOf(epochMs: unknown): string | null {
  const date = new Date(Number(epochMs));
  return epochMs == null || Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
}
