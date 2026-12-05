import { readFileSync } from "node:fs";

/** Reads a recorded, scrubbed site reply from tests/fixtures/<banner>/<name>.json. */
export function fixture(
  name: string,
  banner = "starmarket",
): { request?: unknown; response: unknown } {
  const url = new URL(`../fixtures/${banner}/${name}.json`, import.meta.url);
  return JSON.parse(readFileSync(url, "utf8")) as { request?: unknown; response: unknown };
}
