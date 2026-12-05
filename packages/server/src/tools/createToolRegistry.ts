import { supportedBanners } from "@smsmcp/shared";
import type { AddedItemsStore } from "../config/AddedItemsStore";
import { AddToCartTool } from "./AddToCartTool";
import { ConnectionStatusTool } from "./ConnectionStatusTool";
import { GetCartTool } from "./GetCartTool";
import { GetProductTool } from "./GetProductTool";
import { RemoveFromCartTool } from "./RemoveFromCartTool";
import { SearchProductsTool } from "./SearchProductsTool";
import type { Tool } from "./Tool";
import { ToolRegistry } from "./ToolRegistry";
import { UpdateCartItemTool } from "./UpdateCartItemTool";

/** Every tool the server offers. None of them can check out. */
export function createToolRegistry(deps: {
  readOnly: boolean;
  added: AddedItemsStore;
}): ToolRegistry {
  const tools: Tool[] = [
    new ConnectionStatusTool(supportedBanners()),
    new SearchProductsTool(),
    new GetProductTool(),
    new GetCartTool(deps.added),
    new AddToCartTool(deps.added),
    new UpdateCartItemTool(deps.added),
    new RemoveFromCartTool(deps.added),
  ] as Tool[];
  return new ToolRegistry(tools, { readOnly: deps.readOnly });
}
