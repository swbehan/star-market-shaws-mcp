import { cp, mkdir, rm } from "node:fs/promises";
import { dirname } from "node:path";

/** Makes `to` an exact copy of `from`: files no longer in `from` are gone afterwards. */
export async function replaceFolder(from: string, to: string): Promise<void> {
  await rm(to, { recursive: true, force: true });
  await mkdir(dirname(to), { recursive: true, mode: 0o700 });
  await cp(from, to, { recursive: true });
}
