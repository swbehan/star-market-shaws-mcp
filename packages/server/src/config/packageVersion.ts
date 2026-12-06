import { readFileSync } from "node:fs";
import { z } from "zod";

const PackageJson = z.object({ version: z.string().min(1) });

/** The one version number: packages/server/package.json. */
export function packageVersion(packageJsonUrl: URL): string {
  return PackageJson.parse(JSON.parse(readFileSync(packageJsonUrl, "utf8"))).version;
}
