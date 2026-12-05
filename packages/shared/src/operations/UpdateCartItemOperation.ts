import type { z } from "zod";
import type { CartEntry } from "../parsers/cartEntries";
import type { AccountContext } from "./AccountContext";
import { CartLineOperation } from "./CartLineOperation";
import { type QuantityParams, QuantityParamsSchema, requireLine } from "./cartLineParams";
import { cartRequest } from "./cartRequest";
import type { SiteRequest } from "./SiteRequest";

export class UpdateCartItemOperation extends CartLineOperation<QuantityParams> {
  readonly name = "cart-update";
  readonly paramsSchema: z.ZodType<QuantityParams> = QuantityParamsSchema;

  protected write(ctx: AccountContext, params: QuantityParams, line?: CartEntry): SiteRequest {
    const { entryId } = requireLine(line, params.productId);
    const item = {
      itemId: params.productId,
      qty: params.quantity,
      comments: "",
      entryId,
      isSnsSub: false,
    };
    return cartRequest(ctx, "POST", "items", { cartItemsList: [item], cartCategory: "abs" });
  }
}
