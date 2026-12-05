import type { Command } from "./Command";
import type { HelpCommand } from "./HelpCommand";

const HELP_FLAGS = new Set(["help", "--help", "-h"]);

export class CommandRouter {
  constructor(
    private readonly commands: readonly Command[],
    private readonly help: HelpCommand,
    private readonly defaultCommand: string,
  ) {}

  run(argv: string[]): Promise<number> {
    const [name = this.defaultCommand, ...rest] = argv;
    if (HELP_FLAGS.has(name)) return this.help.run([]);
    const command = this.commands.find((candidate) => candidate.name === name);
    return command ? command.run(rest) : this.help.run([name]);
  }
}
