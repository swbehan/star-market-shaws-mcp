import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["**/dist", "coverage", "**/node_modules", "recon", "spike", ".superpowers"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      "max-classes-per-file": ["error", 1],
      "max-lines": ["error", { max: 150, skipBlankLines: true, skipComments: true }],
      "max-lines-per-function": ["error", { max: 40, skipBlankLines: true, skipComments: true }],
      "max-depth": ["error", 3],
      complexity: ["error", 10],
      "no-restricted-exports": ["error", { restrictDefaultExports: { direct: true } }],
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    },
  },
  {
    files: ["tests/**/*.ts"],
    rules: { "max-lines-per-function": "off", "max-classes-per-file": "off" },
  },
  {
    files: ["eslint.config.js", "vitest.config.ts", "packages/*/build.mjs"],
    rules: { "no-restricted-exports": "off" },
  },
);
