import { execFileSync } from "node:child_process";

export function git(...args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

function lines(output: string): string[] {
  return output === "" ? [] : output.split("\n");
}

export function tags(): string[] {
  return lines(git("tag", "--list", "v*"));
}

export function subjectsSince(tag: string | null): string[] {
  const range = tag ? [`${tag}..HEAD`] : [];
  return lines(git("log", "--format=%s", "--no-merges", ...range));
}

export function refExists(ref: string): boolean {
  try {
    git("rev-parse", "--verify", "--quiet", ref);
    return true;
  } catch {
    return false;
  }
}

export function authorsAhead(base: string, branch: string): string[] {
  return lines(git("log", "--format=%an", `${base}..${branch}`));
}
