import { copyFile, mkdir } from "node:fs/promises";
import { build } from "esbuild";

const shared = { "@smsmcp/shared": "../shared/src/index.ts" };
const entries = [
  { in: "src/background/entry.ts", out: "background", format: "esm" },
  { in: "src/content/entry.ts", out: "content", format: "iife" },
  { in: "src/page/entry.ts", out: "page", format: "iife" },
  { in: "src/popup/entry.ts", out: "popup", format: "iife" },
];

await mkdir("dist", { recursive: true });
for (const entry of entries) {
  await build({
    entryPoints: [entry.in],
    outfile: `dist/${entry.out}.js`,
    bundle: true,
    format: entry.format,
    target: "chrome120",
    alias: shared,
  });
}
await copyFile("manifest.json", "dist/manifest.json");
await copyFile("src/popup/popup.html", "dist/popup.html");
