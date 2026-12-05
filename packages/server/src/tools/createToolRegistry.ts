import { supportedBanners } from "@smsmcp/shared";
import { ConnectionStatusTool } from "./ConnectionStatusTool";
import { GetProductTool } from "./GetProductTool";
import { SearchProductsTool } from "./SearchProductsTool";
import type { Tool } from "./Tool";
import { ToolRegistry } from "./ToolRegistry";

/** Every tool the server offers. None of them can check out. */
export function createToolRegistry(): ToolRegistry {
  const tools: Tool[] = [
    new ConnectionStatusTool(supportedBanners()),
    new SearchProductsTool(),
    new GetProductTool(),
  ] as Tool[];
  return new ToolRegistry(tools);
}
