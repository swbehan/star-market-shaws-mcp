import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AddedItemsStore } from "../../packages/server/src/config/AddedItemsStore";

/** A real AddedItemsStore in a fresh temp folder, with its log lines collected. */
export function tempAddedItems() {
  const dir = join(mkdtempSync(join(tmpdir(), "smsmcp-")), "config");
  const file = join(dir, "added-items.json");
  const logs: string[] = [];
  return { dir, file, logs, store: new AddedItemsStore(file, (line) => logs.push(line)) };
}
