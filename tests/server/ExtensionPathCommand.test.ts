import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ExtensionPathCommand } from "../../packages/server/src/cli/ExtensionPathCommand";
import { replaceFolder } from "../../packages/server/src/config/replaceFolder";

function setup() {
  const root = mkdtempSync(join(tmpdir(), "smsmcp-ext-"));
  const source = join(root, "package", "extension");
  const destination = join(root, "config", "star-market-shaws-mcp", "extension");
  mkdirSync(join(source, "popup"), { recursive: true });
  writeFileSync(join(source, "manifest.json"), '{"version":"0.2.0"}');
  writeFileSync(join(source, "popup", "popup.html"), "<p>new</p>");
  const lines: string[] = [];
  const command = new ExtensionPathCommand(source, destination, replaceFolder, (line) =>
    lines.push(line),
  );
  return { source, destination, lines, command };
}

describe("ExtensionPathCommand", () => {
  it("copies the bundled extension into the config folder", async () => {
    const { destination, command } = setup();
    expect(await command.run()).toBe(0);
    expect(readFileSync(join(destination, "manifest.json"), "utf8")).toBe('{"version":"0.2.0"}');
    expect(readFileSync(join(destination, "popup", "popup.html"), "utf8")).toBe("<p>new</p>");
  });

  it("overwrites stale files and removes files the package no longer ships", async () => {
    const { destination, command } = setup();
    mkdirSync(destination, { recursive: true });
    writeFileSync(join(destination, "manifest.json"), '{"version":"0.1.0"}');
    writeFileSync(join(destination, "old.js"), "stale");
    await command.run();
    expect(readFileSync(join(destination, "manifest.json"), "utf8")).toBe('{"version":"0.2.0"}');
    expect(existsSync(join(destination, "old.js"))).toBe(false);
  });

  it("prints the folder to load and how to find it in the picker", async () => {
    const { destination, lines, command } = setup();
    await command.run();
    expect(lines[0]).toBe(destination);
    const text = lines.join("\n");
    expect(text).toContain("Load unpacked");
    expect(text).toContain("reload");
    expect(text).toContain("Cmd+Shift+G (macOS) or Ctrl+L (Linux)");
  });

  it("leaves the package's own copy alone", async () => {
    const { source, command } = setup();
    await command.run();
    expect(readFileSync(join(source, "manifest.json"), "utf8")).toBe('{"version":"0.2.0"}');
  });
});
