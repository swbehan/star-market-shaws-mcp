import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { build } from "esbuild";

const shared = { "@smsmcp/shared": "../shared/src/index.ts" };
const entries = [
  { in: "src/background/entry.ts", out: "background", format: "esm" },
  { in: "src/content/entry.ts", out: "content", format: "iife" },
  { in: "src/page/entry.ts", out: "page", format: "iife" },
  { in: "src/popup/entry.ts", out: "popup", format: "iife" },
];

await rm("dist", { recursive: true, force: true });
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
const manifest = JSON.parse(await readFile("manifest.json", "utf8"));
const { version } = JSON.parse(await readFile("../server/package.json", "utf8"));
await writeFile("dist/manifest.json", `${JSON.stringify({ ...manifest, version }, null, 2)}\n`);
await copyFile("src/popup/popup.html", "dist/popup.html");
