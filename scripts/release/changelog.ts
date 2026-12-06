const HEADING = "# Changelog";

export function prependChangelog(
  changelog: string,
  version: string,
  date: string,
  notes: string,
): string {
  const body = changelog.startsWith(HEADING) ? changelog.slice(HEADING.length) : `\n${changelog}`;
  const rest = body.replace(/^\s+/, "");
  const section = `## ${version} - ${date}\n\n${notes.trimEnd()}\n`;
  return `${HEADING}\n\n${section}${rest ? `\n${rest}` : ""}`;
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
