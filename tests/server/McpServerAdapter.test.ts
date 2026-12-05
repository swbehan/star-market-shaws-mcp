import { describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { searchResults } from "@smsmcp/shared";
import { McpServerAdapter } from "../../packages/server/src/mcp/McpServerAdapter";
import { createToolRegistry } from "../../packages/server/src/tools/createToolRegistry";
import { FakeBridge } from "../fakes/FakeBridge";
import { fixture } from "../fakes/fixtures";

async function connectedClient(bridge: FakeBridge) {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await new McpServerAdapter(createToolRegistry(), bridge, {
    name: "test",
    version: "0.0.0",
  }).connect(serverSide);
  const client = new Client({ name: "test-client", version: "0.0.0" });
  await client.connect(clientSide);
  return client;
}

describe("McpServerAdapter", () => {
  it("lists the tools to an MCP client", async () => {
    const client = await connectedClient(new FakeBridge());
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name)).toEqual([
      "connection_status",
      "search_products",
      "get_product",
    ]);
    expect(
      tools.find((tool) => tool.name === "search_products")?.inputSchema.properties,
    ).toHaveProperty("query");
  });

  it("runs a tool call end to end", async () => {
    const bridge = new FakeBridge({
      search: async () => searchResults(fixture("search-bananas").response),
    });
    const client = await connectedClient(bridge);
    const result = await client.callTool({
      name: "search_products",
      arguments: { query: "bananas", limit: 2 },
    });
    const text = (result.content as { type: string; text: string }[])
      .map((part) => part.text)
      .join("\n");
    expect(text).toContain("$8.99");
  });
});
