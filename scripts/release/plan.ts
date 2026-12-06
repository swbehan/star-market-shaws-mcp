import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { z } from "zod";
import { prependChangelog, releaseNotesFor } from "./changelog";
import { authorsAhead, refExists, subjectsSince, tags } from "./git";
import {
  latestTag,
  releaseAction,
  releaseBranchIsBotOwned,
  type ReleaseAction,
} from "./releaseAction";

const MANIFEST = "packages/server/package.json";
const CHANGELOG = "CHANGELOG.md";
const Manifest = z.object({ version: z.string() });

function printBranchOwned(): void {
  const owned =
    !refExists("origin/release/next") ||
    releaseBranchIsBotOwned(authorsAhead("origin/main", "origin/release/next"));
  console.log(`owned=${owned}`);
}

function readChangelog(): string {
  return existsSync(CHANGELOG) ? readFileSync(CHANGELOG, "utf8") : "# Changelog\n";
}

function write(action: Extract<ReleaseAction, { kind: "propose" }>): void {
  execFileSync(
    "npm",
    ["version", action.version, "--no-git-tag-version", "-w", "packages/server"],
    { stdio: ["ignore", "ignore", "inherit"] },
  );
  const date = new Date().toISOString().slice(0, 10);
  writeFileSync(CHANGELOG, prependChangelog(readChangelog(), action.version, date, action.notes));
}

function main(args: string[]): void {
  if (args.includes("--branch-owned")) return printBranchOwned();
  const manifest = Manifest.parse(JSON.parse(readFileSync(MANIFEST, "utf8")));
  const allTags = tags();
  const action = releaseAction({
    packageVersion: manifest.version,
    tags: allTags,
    subjectsSinceLastTag: subjectsSince(latestTag(allTags)),
  });
  console.log(`action=${action.kind}`);
  console.log(`version=${action.kind === "none" ? "" : action.version}`);
  if (action.kind === "propose" && args.includes("--write")) write(action);
  const notesFile = args[args.indexOf("--notes") + 1];
  if (action.kind === "publish" && args.includes("--notes") && notesFile) {
    writeFileSync(notesFile, releaseNotesFor(readChangelog(), action.version));
  }
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
