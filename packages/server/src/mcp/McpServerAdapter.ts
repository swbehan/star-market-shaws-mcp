import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import type { Prompt } from "../prompts/Prompt";
import type { ExtensionBridge } from "../bridge/ExtensionBridge";
import type { ToolRegistry } from "../tools/ToolRegistry";
import type { ToolResult } from "../tools/ToolResult";

function toContent(result: ToolResult) {
  const parts = [{ type: "text" as const, text: result.text }];
  if (result.data !== undefined)
    parts.push({ type: "text" as const, text: JSON.stringify(result.data) });
  return { content: parts };
}

/** Publishes the tool registry over MCP. The registry stays free of SDK details. */
export class McpServerAdapter {
  constructor(
    private readonly registry: ToolRegistry,
    private readonly bridge: ExtensionBridge,
    private readonly info: { name: string; version: string },
    private readonly prompts: Prompt[] = [],
  ) {}

  private server: McpServer | undefined;

  async connect(transport: Transport): Promise<void> {
    const server = new McpServer(this.info);
    this.server = server;
    for (const tool of this.registry.list()) {
      server.registerTool(
        tool.name,
        { description: tool.description, inputSchema: tool.input },
        async (args: unknown) => toContent(await this.registry.run(tool.name, args, this.bridge)),
      );
    }
    for (const prompt of this.prompts) {
      server.registerPrompt(
        prompt.name,
        { description: prompt.description, argsSchema: prompt.args },
        (args) => ({
          messages: [
            {
              role: "user" as const,
              content: {
                type: "text" as const,
                text: prompt.render(args as Record<string, string | undefined>),
              },
            },
          ],
        }),
      );
    }
    await server.connect(transport);
  }

  async close(): Promise<void> {
    await this.server?.close();
  }
}
