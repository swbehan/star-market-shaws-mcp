import { cp, rm } from "node:fs/promises";
import { build } from "esbuild";

await rm("dist", { recursive: true, force: true });
await build({
  entryPoints: ["src/main.ts"],
  outfile: "dist/main.js",
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  packages: "external",
  alias: { "@smsmcp/shared": "../shared/src/index.ts" },
  banner: { js: "#!/usr/bin/env node" },
  sourcemap: false,
});

await cp("../extension/dist", "dist/extension", { recursive: true });
