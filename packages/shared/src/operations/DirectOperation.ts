import type { z } from "zod";
import type { OperationName } from "../bridge/messages";
import { ApiChangedError } from "../errors/ApiChangedError";
import { NotLoggedInError } from "../errors/NotLoggedInError";
import type { RequestGuard } from "../guard/RequestGuard";
import type { AccountContext } from "./AccountContext";
import type { Operation } from "./Operation";
import type { OperationRuntime } from "./OperationRuntime";
import type { SiteRequest } from "./SiteRequest";

/** An operation that is one call to the site's own API. Subclasses say how to build it and read the reply. */
export abstract class DirectOperation<P, R> implements Operation<P, R> {
  abstract readonly name: OperationName;
  abstract readonly paramsSchema: z.ZodType<P>;

  constructor(private readonly guard: RequestGuard) {}

  protected abstract build(ctx: AccountContext, params: P): SiteRequest;
  protected abstract parse(body: unknown, params: P): R;

  async run(ctx: AccountContext, params: P, runtime: OperationRuntime): Promise<R> {
    const request = this.build(ctx, params);
    this.guard.check(ctx, request);
    const reply = await runtime.fetchJson(request);
    if (reply.status === 401 || reply.status === 403)
      throw new NotLoggedInError(ctx.banner.homeUrl);
    if (reply.status < 200 || reply.status >= 300) throw new ApiChangedError(this.name);
    return this.parse(reply.body, params);
  }
}
