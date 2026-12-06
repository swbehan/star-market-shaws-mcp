import { readFileSync } from "node:fs";
import { COMMIT_TYPES, parseCommit } from "./conventionalCommit";

function main(): number {
  const subjects = readFileSync(0, "utf8")
    .split("\n")
    .filter((line) => line.trim() !== "");
  const bad = subjects.filter((subject) => parseCommit(subject) === null);
  for (const subject of bad) console.error(`not a conventional commit: ${subject}`);
  if (bad.length > 0) {
    console.error(`Use "type(scope)?: subject" with a type from: ${COMMIT_TYPES.join(", ")}`);
  }
  return bad.length > 0 ? 1 : 0;
}

process.exitCode = main();
