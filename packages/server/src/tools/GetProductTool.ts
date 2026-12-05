import { z } from "zod";
import { ApiChangedError, ProductSchema } from "@smsmcp/shared";
import type { ExtensionBridge } from "../bridge/ExtensionBridge";
import { formatProduct } from "./formatProduct";
import type { Tool } from "./Tool";
import type { ToolResult } from "./ToolResult";

const Input = z.object({
  product_id: z
    .string()
    .regex(/^\d+$/, "product ids are numbers")
    .describe("The id from search_products"),
});

export class GetProductTool implements Tool<z.infer<typeof Input>> {
  readonly name = "get_product";
  readonly writes = false;
  readonly description = "Get current details for one product by the id search_products returned.";
  readonly input = Input;

  async execute(input: z.infer<typeof Input>, bridge: ExtensionBridge): Promise<ToolResult> {
    const reply = ProductSchema.safeParse(
      await bridge.call("product", { productId: input.product_id }),
    );
    if (!reply.success) throw new ApiChangedError("product");
    return { text: formatProduct(reply.data), data: reply.data };
  }
}
