export type PackageInput = { files: string[]; packageVersion: string; manifestVersion: string };

const ALLOWED = [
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

/** What is wrong with the files npm would publish; empty means fine to publish. */
export function packageProblems(input: PackageInput): string[] {
  const unexpected = input.files.filter((file) => !ALLOWED.includes(file));
  const missing = ALLOWED.filter((file) => !input.files.includes(file));
  const problems = [
    ...unexpected.map((file) => `unexpected file ${file}`),
    ...missing.map((file) => `missing ${file}`),
  ];
  if (input.manifestVersion !== input.packageVersion)
    problems.push(
      `extension manifest version ${input.manifestVersion} differs from package version ${input.packageVersion}`,
    );
  return problems;
}
