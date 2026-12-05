/** One `star-market-shaws-mcp <name>` command. Returns the process exit code. */
export interface Command {
  readonly name: string;
  readonly summary: string;
  run(args: string[]): Promise<number>;
}
