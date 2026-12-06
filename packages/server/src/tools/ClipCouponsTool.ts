import { z } from "zod";
import { ApiChangedError, type ClipResult, ClipResultSchema, StoreMcpError } from "@smsmcp/shared";
import type { ExtensionBridge } from "../bridge/ExtensionBridge";
import type { Tool } from "./Tool";
import { STORE_NAME } from "./ToolRegistry";
import type { ToolResult } from "./ToolResult";

const Input = z.object({
  coupon_ids: z
    .array(z.string().regex(/^\d+$/, "coupon ids are numbers"))
    .min(1)
    .max(10)
    .refine((ids) => new Set(ids).size === ids.length, "coupon ids must be unique")
    .describe("Coupon ids from list_coupons or get_cart"),
});
type Input = z.infer<typeof Input>;

const PARTIAL_WARNING =
  "Some of these coupons may already be clipped; check with list_coupons before trying again.";

function resultText(result: ClipResult): string {
  switch (result.outcome) {
    case "clipped":
      return `Clipped ${result.couponId}`;
    case "already-clipped":
      return `${result.couponId} was already clipped`;
    case "refused":
      return `The store refused ${result.couponId}: ${result.reason ?? "no reason given"}`;
    case "not-in-cart":
      return `${result.couponId} isn't linked to anything in the cart; add the item first`;
  }
}

export class ClipCouponsTool implements Tool<Input> {
  readonly name = "clip_coupons";
  readonly writes = true;
  readonly description =
    "Clip digital coupons on the user's account. Clip only coupons for items the user approved, after adding those items to the cart. Coupons the cart doesn't qualify for are reported, not clipped.";
  readonly input = Input;

  async execute(input: Input, bridge: ExtensionBridge): Promise<ToolResult> {
    let raw: unknown;
    try {
      raw = await bridge.call("clip", { couponIds: input.coupon_ids });
    } catch (error) {
      if (!(error instanceof StoreMcpError)) throw error;
      return { text: `${error.userMessage(STORE_NAME)} ${PARTIAL_WARNING}` };
    }
    const reply = z.array(ClipResultSchema).safeParse(raw);
    if (!reply.success) throw new ApiChangedError("clip");
    return { text: reply.data.map(resultText).join("\n"), data: reply.data };
  }
}
