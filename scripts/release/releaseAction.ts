import { compareVersions, nextVersion, parseVersion, type Version } from "./nextVersion";
import { releaseNotes } from "./releaseNotes";

export type ReleaseInput = {
  packageVersion: string;
  tags: string[];
  subjectsSinceLastTag: string[];
};

export type ReleaseAction =
  | { kind: "publish"; version: string }
  | { kind: "propose"; version: string; notes: string }
  | { kind: "none" };

const BOT = "github-actions[bot]";

export function releaseBranchIsBotOwned(authors: string[]): boolean {
  return authors.every((author) => author === BOT);
}

function tagVersions(tags: string[]): Version[] {
  const versions = tags.map((tag) => (tag.startsWith("v") ? parseVersion(tag.slice(1)) : null));
  return versions.filter((version): version is Version => version !== null);
}

function highest(versions: Version[]): Version | null {
  return versions.reduce<Version | null>(
    (best, version) => (best && compareVersions(best, version) >= 0 ? best : version),
    null,
  );
}

export function latestTag(tags: string[]): string | null {
  const best = highest(tagVersions(tags));
  return best ? `v${best.join(".")}` : null;
}

export function releaseAction(input: ReleaseInput): ReleaseAction {
  const current = parseVersion(input.packageVersion);
  if (!current) throw new Error(`not a version: ${input.packageVersion}`);
  const latest = highest(tagVersions(input.tags));
  const publishable =
    input.packageVersion !== "0.0.0" && (!latest || compareVersions(current, latest) > 0);
  if (publishable) return { kind: "publish", version: input.packageVersion };
  const base = latest ? latest.join(".") : input.packageVersion;
  const version = nextVersion(base, input.subjectsSinceLastTag);
  if (!version) return { kind: "none" };
  return { kind: "propose", version, notes: releaseNotes(input.subjectsSinceLastTag) };
}
