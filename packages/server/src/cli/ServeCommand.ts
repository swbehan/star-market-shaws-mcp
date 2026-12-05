import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import type { BridgeServer } from "../bridge/BridgeServer";
import type { McpServerAdapter } from "../mcp/McpServerAdapter";
import type { Command } from "./Command";

/** The default command: what Claude Code runs. stdout belongs to MCP, so logs go to stderr. */
export class ServeCommand implements Command {
  readonly name = "serve";
  readonly summary = "Run the MCP server (Claude Code starts this for you)";

  constructor(
    private readonly bridge: BridgeServer,
    private readonly adapter: McpServerAdapter,
    private readonly log: (line: string) => void,
  ) {}

  async run(): Promise<number> {
    await this.bridge.start();
    if (this.bridge.state() === "port-taken")
      this.log("Another session already talks to the extension; tools will say so.");
    else this.log(`Waiting for the Chrome extension on 127.0.0.1:${this.bridge.port()}.`);
    await this.adapter.connect(new StdioServerTransport());
    return 0;
  }
}
