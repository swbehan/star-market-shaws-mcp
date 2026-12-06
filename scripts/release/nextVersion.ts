import { parseCommit } from "./conventionalCommit";

export type Version = [number, number, number];

export function parseVersion(text: string): Version | null {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(text);
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

export function compareVersions(a: Version, b: Version): number {
  for (let i = 0; i < 3; i++) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

type Bump = "major" | "minor" | "patch";

function bumpFor(subjects: string[], major: number): Bump | null {
  let bump: Bump | null = null;
  for (const commit of subjects.map(parseCommit)) {
    if (!commit) continue;
    if (commit.breaking) return major >= 1 ? "major" : "minor";
    if (commit.type === "feat") bump = "minor";
    else if ((commit.type === "fix" || commit.type === "perf") && bump === null) bump = "patch";
  }
  return bump;
}

export function nextVersion(current: string, subjects: string[]): string | null {
  const version = parseVersion(current);
  if (!version) throw new Error(`not a version: ${current}`);
  const [major, minor, patch] = version;
  const bump = bumpFor(subjects, major);
  if (bump === "major") return `${major + 1}.0.0`;
  if (bump === "minor") return `${major}.${minor + 1}.0`;
  if (bump === "patch") return `${major}.${minor}.${patch + 1}`;
  return null;
}
