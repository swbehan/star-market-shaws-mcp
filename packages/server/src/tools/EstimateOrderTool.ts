import { z } from "zod";
import type { ExtensionBridge } from "../bridge/ExtensionBridge";
import { productIdInput, quantityInput } from "./cartInputs";
import { estimateOrder } from "./estimateOrder";
import { formatEstimate } from "./formatEstimate";
import { productCoupons } from "./productCouponsReply";
import type { Tool } from "./Tool";
import type { ToolResult } from "./ToolResult";

const Input = z.object({
  items: z
    .array(z.object({ product_id: productIdInput, quantity: quantityInput }))
    .min(1)
    .max(30)
    .refine((items) => new Set(items.map((item) => item.product_id)).size === items.length, {
      message: "product ids must be unique",
    }),
  coupon_ids: z
    .array(z.string())
    .optional()
    .describe("Count only these coupons; leave out to count every coupon that qualifies"),
});
type Input = z.infer<typeof Input>;

export class EstimateOrderTool implements Tool<Input> {
  readonly name = "estimate_order";
  readonly writes = false;
  readonly description =
    "Estimate what items would cost, without adding anything: regular total, member savings, coupon savings and estimated total. Use it to show the user the cost before they approve adding items. Each item counts its best coupon only.";
  readonly input = Input;

  async execute(input: Input, bridge: ExtensionBridge): Promise<ToolResult> {
    const items = input.items.map((item) => ({
      productId: item.product_id,
      quantity: item.quantity,
    }));
    const data = await productCoupons(
      items.map((item) => item.productId),
      bridge,
    );
    const estimate = estimateOrder(items, data, input.coupon_ids);
    return { text: formatEstimate(estimate), data: estimate };
  }
}
