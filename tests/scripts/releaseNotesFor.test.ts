import { describe, expect, it } from "vitest";
import { releaseNotesFor } from "../../scripts/release/changelog";

describe("releaseNotesFor", () => {
  it("returns the version's section with a trailing newline", () => {
    const text = "# Changelog\n\n## 0.1.0 - 2026-12-07\n\n### Fixes\n\n- b\n";
    expect(releaseNotesFor(text, "0.1.0")).toBe("### Fixes\n\n- b\n");
  });

  it("refuses when the changelog has no section for the version", () => {
    expect(() => releaseNotesFor("# Changelog\n", "0.1.0")).toThrow(
      "CHANGELOG.md has no notes for 0.1.0",
    );
  });

  it("refuses when the version's section is empty", () => {
    const text = "# Changelog\n\n## 0.1.0 - 2026-12-07\n\n   \n\n## 0.0.1 - 2026-12-01\n\n- a\n";
    expect(() => releaseNotesFor(text, "0.1.0")).toThrow("CHANGELOG.md has no notes for 0.1.0");
  });
});
