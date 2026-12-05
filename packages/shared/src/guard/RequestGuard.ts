import { BlockedRequestError } from "../errors/BlockedRequestError";
import type { AccountContext } from "../operations/AccountContext";
import type { SiteRequest } from "../operations/SiteRequest";
import { DENY_PATTERNS, READ_ONLY_PATTERNS } from "./denyPatterns";

/** The last check before anything reaches the site. It cannot be configured away. */
export class RequestGuard {
  check(ctx: AccountContext, request: SiteRequest): void {
    const { url, method } = request;
    if (!ctx.banner.ownsUrl(url)) throw new BlockedRequestError(url.origin);
    const target = `${url.host}${url.pathname}`;
    if (DENY_PATTERNS.some((pattern) => pattern.test(target)))
      throw new BlockedRequestError(url.pathname);
    const isWrite = method !== "GET";
    if (isWrite && READ_ONLY_PATTERNS.some((pattern) => pattern.test(url.pathname))) {
      throw new BlockedRequestError(url.pathname);
    }
  }
}
