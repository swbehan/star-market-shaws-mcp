import { parseCommit } from "./conventionalCommit";

const SECTIONS: [string, string][] = [
  ["feat", "Features"],
  ["fix", "Fixes"],
  ["perf", "Performance"],
];

export function releaseNotes(subjects: string[]): string {
  const commits = subjects.flatMap((subject) => parseCommit(subject) ?? []);
  const blocks = SECTIONS.flatMap(([type, title]) => {
    const lines = commits.filter((commit) => commit.type === type).map((c) => `- ${c.subject}`);
    return lines.length > 0 ? [`### ${title}\n\n${lines.join("\n")}\n`] : [];
  });
  return blocks.join("\n");
}
