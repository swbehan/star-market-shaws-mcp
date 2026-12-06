import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { z } from "zod";
import { packageProblems } from "./packageProblems";

const PackResult = z.array(
  z.object({ version: z.string(), files: z.array(z.object({ path: z.string() })) }),
);
const Manifest = z.object({ version: z.string() });

function main(): number {
  const json = execFileSync("npm", ["pack", "--dry-run", "--json", "-w", "packages/server"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
  const [pack] = PackResult.parse(JSON.parse(json));
  if (!pack) throw new Error("npm pack reported nothing");
  const manifest = Manifest.parse(
    JSON.parse(readFileSync("packages/server/dist/extension/manifest.json", "utf8")),
  );
  const problems = packageProblems({
    files: pack.files.map((file) => file.path),
    packageVersion: pack.version,
    manifestVersion: manifest.version,
  });
  for (const problem of problems) console.error(problem);
  if (problems.length === 0) console.log(`Package ${pack.version} is fine to publish.`);
  return problems.length === 0 ? 0 : 1;
}

process.exitCode = main();
