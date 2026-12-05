import type { OperationName } from "../bridge/messages";
import { ApiChangedError } from "../errors/ApiChangedError";
import { NotLoggedInError } from "../errors/NotLoggedInError";
import type { RequestGuard } from "../guard/RequestGuard";
import { rejectionIn } from "../parsers/cartReply";
import type { AccountContext } from "./AccountContext";
import type { OperationRuntime } from "./OperationRuntime";
import type { SiteRequest } from "./SiteRequest";

export type CartCallDeps = { guard: RequestGuard; runtime: OperationRuntime; name: OperationName };

/** Guards and sends one cart call; returns the reply body or throws for a bad status. */
export async function sendCartRequest(
  deps: CartCallDeps,
  ctx: AccountContext,
  request: SiteRequest,
): Promise<unknown> {
  deps.guard.check(ctx, request);
  const reply = await deps.runtime.fetchJson(request);
  if (reply.status === 401 || reply.status === 403) throw new NotLoggedInError(ctx.banner.homeUrl);
  if (reply.status >= 200 && reply.status < 300) return reply.body;
  throw rejectionIn(reply.body) ?? new ApiChangedError(deps.name);
}
