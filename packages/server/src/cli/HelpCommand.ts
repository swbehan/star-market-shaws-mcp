import type { Command } from "./Command";

export class HelpCommand implements Command {
  readonly name = "help";
  readonly summary = "Show this help";

  constructor(
    private readonly commands: () => readonly Command[],
    private readonly out: (line: string) => void,
  ) {}

  async run(args: string[]): Promise<number> {
    const [unknown] = args;
    if (unknown) this.out(`Unknown command "${unknown}".\n`);
    this.out("Usage: star-market-shaws-mcp [command]\n");
    for (const command of this.commands())
      this.out(`  ${command.name.padEnd(16)} ${command.summary}`);
    this.out(`  ${this.name.padEnd(16)} ${this.summary}`);
    return unknown ? 1 : 0;
  }
}
