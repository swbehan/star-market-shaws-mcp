import type { z } from "zod";
import { InvalidInputError } from "../errors/InvalidInputError";
import type { CartEntry } from "../parsers/cartEntries";
import type { AccountContext } from "./AccountContext";
import { CartLineOperation } from "./CartLineOperation";
import { type QuantityParams, QuantityParamsSchema } from "./cartLineParams";
import { cartRequest } from "./cartRequest";
import type { SiteRequest } from "./SiteRequest";

/** Adds a product that isn't in the cart yet. A product already there is left as the user set it. */
export class AddToCartOperation extends CartLineOperation<QuantityParams> {
  readonly name = "cart-add";
  readonly paramsSchema: z.ZodType<QuantityParams> = QuantityParamsSchema;

  protected write(ctx: AccountContext, params: QuantityParams, line?: CartEntry): SiteRequest {
    if (line) {
      throw new InvalidInputError(
        `${params.productId} is already in your cart (quantity ${line.quantity}); use update_cart_item to change it`,
      );
    }
    const item = { itemId: params.productId, qty: params.quantity, comments: "", isSnsSub: false };
    return cartRequest(ctx, "POST", "items", { cartItemsList: [item], cartCategory: "abs" });
  }
}
