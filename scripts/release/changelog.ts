const HEADING = "# Changelog";

/** Inserts the version's section above the newest existing one, below the heading and any intro. */
export function prependChangelog(
  changelog: string,
  version: string,
  date: string,
  notes: string,
): string {
  const body = changelog.startsWith(HEADING) ? changelog.slice(HEADING.length) : `\n${changelog}`;
  const firstSection = body.search(/^## /m);
  const intro = firstSection < 0 ? body : body.slice(0, firstSection);
  const older = firstSection < 0 ? "" : body.slice(firstSection);
  const blocks = [HEADING, intro.trim(), `## ${version} - ${date}`, notes.trim(), older.trim()];
  return `${blocks.filter((block) => block !== "").join("\n\n")}\n`;
}

export function changelogSection(changelog: string, version: string): string | null {
  const lines = changelog.split("\n");
  const start = lines.findIndex((line) => line.startsWith(`## ${version} - `));
  if (start < 0) return null;
  const length = lines.slice(start + 1).findIndex((line) => line.startsWith("## "));
  const end = length < 0 ? lines.length : start + 1 + length;
  return lines
    .slice(start + 1, end)
    .join("\n")
    .trim();
}

/** The GitHub Release notes for a version. Throws rather than publish a release with no notes. */
export function releaseNotesFor(changelog: string, version: string): string {
  const section = changelogSection(changelog, version);
  if (!section) throw new Error(`CHANGELOG.md has no notes for ${version}. Add them, then rerun.`);
  return `${section}\n`;
}
