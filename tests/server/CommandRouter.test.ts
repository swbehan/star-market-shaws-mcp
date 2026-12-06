import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import type { Command } from "../../packages/server/src/cli/Command";
import { CommandRouter } from "../../packages/server/src/cli/CommandRouter";
import { HelpCommand } from "../../packages/server/src/cli/HelpCommand";
import { VersionCommand } from "../../packages/server/src/cli/VersionCommand";
import { packageVersion } from "../../packages/server/src/config/packageVersion";

class Recording implements Command {
  ran: string[][] = [];
  constructor(
    readonly name: string,
    readonly summary: string,
  ) {}
  async run(args: string[]): Promise<number> {
    this.ran.push(args);
    return 0;
  }
}

function setup() {
  const serve = new Recording("serve", "Run the MCP server");
  const extension = new Recording("extension", "Show where the extension is");
  const lines: string[] = [];
  const help = new HelpCommand(
    () => [serve, extension],
    (line) => lines.push(line),
  );
  return { serve, extension, lines, router: new CommandRouter([serve, extension], help, "serve") };
}

describe("CommandRouter", () => {
  it("serves when given no arguments", async () => {
    const { serve, router } = setup();
    expect(await router.run([])).toBe(0);
    expect(serve.ran).toEqual([[]]);
  });

  it("runs a named command with its arguments", async () => {
    const { extension, router } = setup();
    await router.run(["extension", "--x"]);
    expect(extension.ran).toEqual([["--x"]]);
  });

  it("prints help for --help", async () => {
    const { lines, router } = setup();
    expect(await router.run(["--help"])).toBe(0);
    expect(lines.join("\n")).toContain("extension");
  });

  it("prints help and fails for an unknown command", async () => {
    const { lines, router } = setup();
    expect(await router.run(["checkout"])).toBe(1);
    expect(lines.join("\n")).toContain('Unknown command "checkout"');
  });

  it("prints the package.json version for --version", async () => {
    const url = new URL("../../packages/server/package.json", import.meta.url);
    const version = packageVersion(url);
    expect(version).toBe(JSON.parse(readFileSync(url, "utf8")).version);
    const lines: string[] = [];
    const command = new VersionCommand(version, (line) => lines.push(line));
    const help = new HelpCommand(
      () => [command],
      (line) => lines.push(line),
    );
    expect(await new CommandRouter([command], help, "--version").run(["--version"])).toBe(0);
    expect(lines).toEqual([version]);
  });
});
