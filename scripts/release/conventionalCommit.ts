export const COMMIT_TYPES = [
  "feat",
  "fix",
  "perf",
  "refactor",
  "docs",
  "test",
  "build",
  "ci",
  "chore",
  "style",
  "revert",
] as const;

export type ParsedCommit = { type: string; breaking: boolean; subject: string };

const SUBJECT = /^([a-z]+)(?:\([^)]+\))?(!)?: (.+)$/;

export function parseCommit(subject: string): ParsedCommit | null {
  const match = SUBJECT.exec(subject);
  if (!match) return null;
  const [, type, bang, text] = match;
  if (!type || !text || !(COMMIT_TYPES as readonly string[]).includes(type)) return null;
  return { type, breaking: bang === "!", subject: text };
}
