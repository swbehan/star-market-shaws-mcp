import { z } from "zod";
import type { OperationName } from "../bridge/messages";
import type { Cart } from "../domain/Cart";
import type { RequestGuard } from "../guard/RequestGuard";
import { cartFromReply } from "../parsers/cartFromReply";
import type { AccountContext } from "./AccountContext";
import { cartRequest } from "./cartRequest";
import type { Operation } from "./Operation";
import type { OperationRuntime } from "./OperationRuntime";
import { sendCartRequest } from "./sendCartRequest";

const ParamsSchema = z.strictObject({});
type Params = z.infer<typeof ParamsSchema>;

export class GetCartOperation implements Operation<Params, Cart> {
  readonly name: OperationName = "cart";
  readonly paramsSchema: z.ZodType<Params> = ParamsSchema;

  constructor(private readonly guard: RequestGuard) {}

  async run(ctx: AccountContext, _params: Params, runtime: OperationRuntime): Promise<Cart> {
    const deps = { guard: this.guard, runtime, name: this.name };
    const body = await sendCartRequest(deps, ctx, cartRequest(ctx, "POST", "customer", {}));
    return cartFromReply(body, ctx.banner.id, this.name);
  }
}
