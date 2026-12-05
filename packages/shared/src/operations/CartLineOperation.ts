import type { z } from "zod";
import type { OperationName } from "../bridge/messages";
import type { Cart } from "../domain/Cart";
import type { RequestGuard } from "../guard/RequestGuard";
import { type CartEntry, cartEntries } from "../parsers/cartEntries";
import { cartFromReply } from "../parsers/cartFromReply";
import type { AccountContext } from "./AccountContext";
import { cartRequest } from "./cartRequest";
import type { Operation } from "./Operation";
import type { OperationRuntime } from "./OperationRuntime";
import type { SiteRequest } from "./SiteRequest";
import { sendCartRequest } from "./sendCartRequest";

/**
 * A change to one cart line. Reads the cart first, because the site addresses lines by an
 * entry id only the cart knows, then sends the change and returns the cart it answers with.
 */
export abstract class CartLineOperation<P extends { productId: string }> implements Operation<
  P,
  Cart
> {
  abstract readonly name: OperationName;
  abstract readonly paramsSchema: z.ZodType<P>;

  constructor(private readonly guard: RequestGuard) {}

  /** The change to send; throws instead when it must not be sent. */
  protected abstract write(
    ctx: AccountContext,
    params: P,
    line: CartEntry | undefined,
  ): SiteRequest;

  async run(ctx: AccountContext, params: P, runtime: OperationRuntime): Promise<Cart> {
    const deps = { guard: this.guard, runtime, name: this.name };
    const current = await sendCartRequest(deps, ctx, cartRequest(ctx, "POST", "customer", {}));
    const line = cartEntries(current, this.name).find(
      (entry) => entry.productId === params.productId,
    );
    const reply = await sendCartRequest(deps, ctx, this.write(ctx, params, line));
    return cartFromReply(reply, ctx.banner.id, this.name);
  }
}
