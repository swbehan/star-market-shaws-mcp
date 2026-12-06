import { describe, expect, it } from "vitest";
import { packageProblems } from "../../scripts/packageProblems";

const good = [
  "package.json",
  "README.md",
  "LICENSE",
  "dist/main.js",
  "dist/extension/manifest.json",
  "dist/extension/background.js",
  "dist/extension/content.js",
  "dist/extension/page.js",
  "dist/extension/popup.js",
  "dist/extension/popup.html",
];
const versions = { packageVersion: "0.1.0", manifestVersion: "0.1.0" };

describe("packageProblems", () => {
  it("accepts exactly the allowed files", () => {
    expect(packageProblems({ files: good, ...versions })).toEqual([]);
  });

  it("flags a file that should not ship", () => {
    expect(packageProblems({ files: [...good, "dist/main.js.map"], ...versions })).toEqual([
      "unexpected file dist/main.js.map",
    ]);
  });

  it("flags sources and tests", () => {
    expect(
      packageProblems({ files: [...good, "src/main.ts", "tests/a.test.ts"], ...versions }),
    ).toEqual(["unexpected file src/main.ts", "unexpected file tests/a.test.ts"]);
  });

  it("flags a missing file", () => {
    expect(packageProblems({ files: good.filter((f) => f !== "LICENSE"), ...versions })).toEqual([
      "missing LICENSE",
    ]);
  });

  it("flags a manifest version that differs from the package version", () => {
    expect(
      packageProblems({ files: good, packageVersion: "0.1.0", manifestVersion: "0.0.9" }),
    ).toEqual(["extension manifest version 0.0.9 differs from package version 0.1.0"]);
  });
});
