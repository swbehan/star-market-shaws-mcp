import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import type { BridgeServer } from "../bridge/BridgeServer";
import type { McpServerAdapter } from "../mcp/McpServerAdapter";
import type { Command } from "./Command";

/** How the server talks to Claude Code, and the signal that Claude Code is gone. */
export interface StdioLink {
  transport: () => Transport;
  closed: Promise<void>;
}

/** The default command: what Claude Code runs. stdout belongs to MCP, so logs go to stderr. */
export class ServeCommand implements Command {
  readonly name = "serve";
  readonly summary = "Run the MCP server (Claude Code starts this for you)";

  constructor(
    private readonly bridge: Pick<BridgeServer, "start" | "stop" | "state" | "port">,
    private readonly adapter: Pick<McpServerAdapter, "connect" | "close">,
    private readonly log: (line: string) => void,
    private readonly stdio: StdioLink,
  ) {}

  async run(): Promise<number> {
    await this.bridge.start();
    if (this.bridge.state() === "port-taken")
      this.log("Another session already talks to the extension; tools will say so.");
    else this.log(`Waiting for the Chrome extension on 127.0.0.1:${this.bridge.port()}.`);
    await this.adapter.connect(this.stdio.transport());
    await this.stdio.closed;
    try {
      await this.adapter.close();
    } finally {
      await this.bridge.stop();
    }
    this.log("Claude Code closed the connection; stopping.");
    return 0;
  }
}
