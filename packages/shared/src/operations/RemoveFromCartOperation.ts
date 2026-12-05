import { z } from "zod";
import type { CartEntry } from "../parsers/cartEntries";
import type { AccountContext } from "./AccountContext";
import { CartLineOperation } from "./CartLineOperation";
import { productIdSchema, requireLine } from "./cartLineParams";
import { cartRequest } from "./cartRequest";
import type { SiteRequest } from "./SiteRequest";

const ParamsSchema = z.strictObject({ productId: productIdSchema });
type Params = z.infer<typeof ParamsSchema>;

export class RemoveFromCartOperation extends CartLineOperation<Params> {
  readonly name = "cart-remove";
  readonly paramsSchema: z.ZodType<Params> = ParamsSchema;

  protected write(ctx: AccountContext, params: Params, line?: CartEntry): SiteRequest {
    const { entryId } = requireLine(line, params.productId);
    const item = { itemId: params.productId, entryId };
    return cartRequest(ctx, "DELETE", "items", { cartItemsList: [item], cartCategory: "abs" });
  }
}
