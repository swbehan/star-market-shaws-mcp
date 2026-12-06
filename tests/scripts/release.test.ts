import { describe, expect, it } from "vitest";
import { changelogSection, prependChangelog } from "../../scripts/release/changelog";
import { parseCommit } from "../../scripts/release/conventionalCommit";
import { nextVersion } from "../../scripts/release/nextVersion";
import { releaseAction, releaseBranchIsBotOwned } from "../../scripts/release/releaseAction";
import { releaseNotes } from "../../scripts/release/releaseNotes";

describe("parseCommit", () => {
  it("rejects merge commits", () => {
    expect(parseCommit("Merge pull request #4 from x")).toBeNull();
  });

  it("rejects unknown types", () => {
    expect(parseCommit("wip: thing")).toBeNull();
  });

  it("reads type, scope and subject", () => {
    expect(parseCommit("fix(server): ok")).toEqual({ type: "fix", breaking: false, subject: "ok" });
  });

  it("reads the breaking mark", () => {
    expect(parseCommit("feat!: drop x")).toEqual({
      type: "feat",
      breaking: true,
      subject: "drop x",
    });
  });
});

describe("nextVersion", () => {
  it("bumps minor for a feature", () => {
    expect(nextVersion("0.0.0", ["feat: a", "fix: b"])).toBe("0.1.0");
  });

  it("bumps patch for a fix", () => {
    expect(nextVersion("0.1.0", ["fix: b", "docs: c"])).toBe("0.1.1");
  });

  it("bumps minor for a breaking change below 1.0", () => {
    expect(nextVersion("0.1.1", ["feat!: drop x"])).toBe("0.2.0");
  });

  it("bumps major for a breaking change from 1.0", () => {
    expect(nextVersion("1.2.3", ["refactor!: y"])).toBe("2.0.0");
  });

  it("returns null when nothing is releasable", () => {
    expect(nextVersion("0.1.0", ["docs: a", "test: b", "chore: c"])).toBeNull();
  });
});

describe("releaseNotes", () => {
  it("groups by section in commit order", () => {
    const notes = releaseNotes(["fix(x): b", "feat: a", "perf: p", "feat: c", "docs: d"]);
    expect(notes).toBe("### Features\n\n- a\n- c\n\n### Fixes\n\n- b\n\n### Performance\n\n- p\n");
  });
});

describe("changelog", () => {
  it("prepends under the heading and reads the section back", () => {
    const text = prependChangelog("# Changelog\n", "0.1.0", "2026-12-07", "### Fixes\n\n- b\n");
    expect(text).toBe("# Changelog\n\n## 0.1.0 - 2026-12-07\n\n### Fixes\n\n- b\n");
    expect(changelogSection(text, "0.1.0")).toBe("### Fixes\n\n- b");
  });

  it("puts the newest version first and finds older ones", () => {
    const older = prependChangelog("# Changelog\n", "0.1.0", "2026-12-07", "### Fixes\n\n- b\n");
    const text = prependChangelog(older, "0.2.0", "2026-12-08", "### Features\n\n- a\n");
    expect(text.indexOf("## 0.2.0")).toBeLessThan(text.indexOf("## 0.1.0"));
    expect(changelogSection(text, "0.1.0")).toBe("### Fixes\n\n- b");
    expect(changelogSection(text, "0.3.0")).toBeNull();
  });

  it("keeps intro text above the new section and older sections below it", () => {
    const intro = "# Changelog\n\nEvery release, newest first.\n";
    const older = prependChangelog(intro, "0.1.0", "2026-12-07", "### Fixes\n\n- b\n");
    expect(older).toBe(
      "# Changelog\n\nEvery release, newest first.\n\n## 0.1.0 - 2026-12-07\n\n### Fixes\n\n- b\n",
    );
    const text = prependChangelog(older, "0.2.0", "2026-12-08", "### Features\n\n- a\n");
    expect(text).toBe(
      "# Changelog\n\nEvery release, newest first.\n\n" +
        "## 0.2.0 - 2026-12-08\n\n### Features\n\n- a\n\n" +
        "## 0.1.0 - 2026-12-07\n\n### Fixes\n\n- b\n",
    );
    expect(changelogSection(text, "0.2.0")).toBe("### Features\n\n- a");
    expect(changelogSection(text, "0.1.0")).toBe("### Fixes\n\n- b");
  });
});

describe("releaseAction", () => {
  it("never publishes 0.0.0", () => {
    expect(
      releaseAction({ packageVersion: "0.0.0", tags: [], subjectsSinceLastTag: ["feat: a"] }),
    ).toMatchObject({ kind: "propose", version: "0.1.0" });
  });

  it("publishes an untagged version above the latest tag", () => {
    expect(
      releaseAction({
        packageVersion: "0.1.0",
        tags: [],
        subjectsSinceLastTag: ["chore(release): 0.1.0"],
      }),
    ).toEqual({ kind: "publish", version: "0.1.0" });
    expect(
      releaseAction({ packageVersion: "0.10.0", tags: ["v0.9.0"], subjectsSinceLastTag: [] }),
    ).toEqual({ kind: "publish", version: "0.10.0" });
  });

  it("does nothing when the version is tagged and nothing is releasable", () => {
    expect(
      releaseAction({
        packageVersion: "0.1.0",
        tags: ["v0.1.0"],
        subjectsSinceLastTag: ["docs: x"],
      }),
    ).toEqual({ kind: "none" });
  });

  it("never publishes below the latest tag", () => {
    expect(
      releaseAction({ packageVersion: "0.1.0", tags: ["v0.2.0"], subjectsSinceLastTag: [] }),
    ).toEqual({ kind: "none" });
  });

  it("proposes from the latest tag, comparing numerically", () => {
    expect(
      releaseAction({
        packageVersion: "0.9.0",
        tags: ["v0.9.0", "v0.10.0"],
        subjectsSinceLastTag: ["fix: a"],
      }),
    ).toMatchObject({ kind: "propose", version: "0.10.1", notes: "### Fixes\n\n- a\n" });
  });
});

describe("releaseBranchIsBotOwned", () => {
  it("is true only when every author is the bot", () => {
    expect(releaseBranchIsBotOwned(["github-actions[bot]"])).toBe(true);
    expect(releaseBranchIsBotOwned(["github-actions[bot]", "Sean Behan"])).toBe(false);
  });
});
