import { z } from "zod";
import { ApiChangedError, ProductSchema } from "@smsmcp/shared";
import type { ExtensionBridge } from "../bridge/ExtensionBridge";
import { formatProduct } from "./formatProduct";
import type { Tool } from "./Tool";
import type { ToolResult } from "./ToolResult";

const Input = z.object({
  query: z
    .string()
    .trim()
    .min(1, "query is empty")
    .max(100)
    .describe("What to search for, e.g. 'bananas'"),
  limit: z.number().int().min(1).max(30).default(10).describe("How many products to return (1-30)"),
});

export class SearchProductsTool implements Tool<z.infer<typeof Input>> {
  readonly name = "search_products";
  readonly writes = false;
  readonly description =
    "Search the user's Star Market or Shaw's store. Returns products with current price, regular price, unit price, size, stock, and how many coupons apply. Use the unit price to compare sizes.";
  readonly input = Input;

  async execute(input: z.infer<typeof Input>, bridge: ExtensionBridge): Promise<ToolResult> {
    const reply = z.array(ProductSchema).safeParse(await bridge.call("search", input));
    if (!reply.success) throw new ApiChangedError("search");
    if (reply.data.length === 0)
      return { text: `No products found for "${input.query}".`, data: [] };
    return { text: reply.data.map(formatProduct).join("\n"), data: reply.data };
  }
}
