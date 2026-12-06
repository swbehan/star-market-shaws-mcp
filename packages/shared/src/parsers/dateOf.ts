/** The site's epoch-millisecond date as YYYY-MM-DD (UTC), or null when absent, blank or unreadable. */
export function dateOf(epochMs: unknown): string | null {
  if (epochMs == null || (typeof epochMs === "string" && !epochMs.trim())) return null;
  const date = new Date(Number(epochMs));
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
}
