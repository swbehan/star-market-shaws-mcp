import { z } from "zod";
import { ApiChangedError, CouponSchema } from "@smsmcp/shared";
import type { ExtensionBridge } from "../bridge/ExtensionBridge";
import { formatCoupon } from "./formatCoupon";
import type { Tool } from "./Tool";
import type { ToolResult } from "./ToolResult";
import { productIdInput } from "./cartInputs";

const Input = z
  .object({
    product_ids: z
      .array(productIdInput)
      .min(1)
      .max(30)
      .optional()
      .describe("Product ids to find coupons for"),
    query: z.string().trim().min(1).max(100).optional().describe("Search all coupons, e.g. 'dole'"),
  })
  .refine((input) => (input.product_ids === undefined) !== (input.query === undefined), {
    message: "give exactly one of product_ids and query",
  });
type Input = z.infer<typeof Input>;

const Coupons = z.array(CouponSchema);
const ProductCoupons = z.object({ coupons: Coupons }).passthrough();

export class ListCouponsTool implements Tool<Input> {
  readonly name = "list_coupons";
  readonly writes = false;
  readonly description =
    "List digital coupons, either the ones that apply to some products (product_ids) or by search (query); give exactly one. Shows value, whether it's clipped, minimum quantity, end date and the coupon id that clip_coupons takes.";
  readonly input = Input;

  async execute(input: Input, bridge: ExtensionBridge): Promise<ToolResult> {
    const coupons = input.product_ids
      ? await this.forProducts(input.product_ids, bridge)
      : await this.search(input.query ?? "", bridge);
    const subject = input.product_ids
      ? `products ${input.product_ids.join(", ")}`
      : `"${input.query}"`;
    if (coupons.length === 0) return { text: `No coupons found for ${subject}.`, data: [] };
    return { text: coupons.map(formatCoupon).join("\n"), data: coupons };
  }

  private async forProducts(productIds: string[], bridge: ExtensionBridge) {
    const reply = ProductCoupons.safeParse(await bridge.call("product-coupons", { productIds }));
    if (!reply.success) throw new ApiChangedError("product-coupons");
    return reply.data.coupons;
  }

  private async search(query: string, bridge: ExtensionBridge) {
    const reply = Coupons.safeParse(await bridge.call("coupons", { query }));
    if (!reply.success) throw new ApiChangedError("coupons");
    return reply.data;
  }
}
