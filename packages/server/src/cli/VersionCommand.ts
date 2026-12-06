import type { Command } from "./Command";

export class VersionCommand implements Command {
  readonly name = "--version";
  readonly summary = "Show the version";

  constructor(
    private readonly version: string,
    private readonly out: (line: string) => void,
  ) {}

  async run(): Promise<number> {
    this.out(this.version);
    return 0;
  }
}
