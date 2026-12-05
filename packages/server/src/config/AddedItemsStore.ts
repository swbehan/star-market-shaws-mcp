import { chmodSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { z } from "zod";
import type { BannerId } from "@smsmcp/shared";

const FileSchema = z.partialRecord(z.enum(["starmarket", "shaws"]), z.array(z.string()));
type Added = z.infer<typeof FileSchema>;

/**
 * Product ids Claude put in the cart, per store, so tools can tell them from the user's own
 * items. Holds nothing else. A missing or broken file counts as empty, so every line is
 * treated as the user's: the cautious default.
 */
export class AddedItemsStore {
  private added: Added | null = null;

  constructor(
    private readonly file: string,
    private readonly log: (line: string) => void,
  ) {}

  has(banner: BannerId, productId: string): boolean {
    return (this.load()[banner] ?? []).includes(productId);
  }

  addedAnywhere(productId: string): boolean {
    return Object.values(this.load()).some((ids) => ids.includes(productId));
  }

  add(banner: BannerId, productId: string): void {
    if (this.has(banner, productId)) return;
    this.save(banner, [...(this.load()[banner] ?? []), productId]);
  }

  remove(banner: BannerId, productId: string): void {
    this.save(
      banner,
      (this.load()[banner] ?? []).filter((id) => id !== productId),
    );
  }

  keepOnly(banner: BannerId, productIds: readonly string[]): void {
    const current = this.load()[banner] ?? [];
    const kept = current.filter((id) => productIds.includes(id));
    if (kept.length !== current.length) this.save(banner, kept);
  }

  private load(): Added {
    this.added ??= this.read();
    return this.added;
  }

  private read(): Added {
    let text: string;
    try {
      text = readFileSync(this.file, "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT")
        this.log(`Can't read ${this.file}; starting empty.`);
      return {};
    }
    const parsed = FileSchema.safeParse(safeJson(text));
    if (parsed.success) return parsed.data;
    this.log(`${this.file} is not valid; starting empty.`);
    return {};
  }

  private save(banner: BannerId, ids: string[]): void {
    this.added = { ...this.load(), [banner]: ids };
    try {
      mkdirSync(dirname(this.file), { recursive: true, mode: 0o700 });
      writeFileSync(this.file, `${JSON.stringify(this.added)}\n`, { mode: 0o600 });
      chmodSync(this.file, 0o600);
    } catch {
      this.log(`Can't write ${this.file}; Claude's additions won't be remembered after a restart.`);
    }
  }
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
