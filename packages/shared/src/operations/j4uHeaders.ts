import { ApiChangedError } from "../errors/ApiChangedError";
import type { AccountContext } from "./AccountContext";

/** The page's coupon client, which the clip can't be sent without. */
export function requireCouponClient(ctx: AccountContext): { id: string; secret: string } {
  if (!ctx.couponClient) throw new ApiChangedError("clip");
  return ctx.couponClient;
}

/**
 * Headers for the site's coupon service, as its own page sends them. Content-Type is left
 * to the page fetcher, which sets it for every request with a body.
 */
export function j4uHeaders(ctx: AccountContext, kind: "list" | "clip"): Record<string, string> {
  const common = { "X-SWY_API_KEY": "emjou", "X-SWY_BANNER": ctx.banner.id };
  if (kind === "list") {
    return {
      Authorization: `Bearer ${ctx.shopToken}`,
      ...common,
      "X-SWY_VERSION": "1.0",
      "X-SWY-APPLICATION-TYPE": "web",
    };
  }
  const client = requireCouponClient(ctx);
  return {
    "X-IBM-Client-Id": client.id,
    "X-IBM-Client-Secret": client.secret,
    "X-swyConsumerDirectoryPro": ctx.shopToken,
    ...common,
    "X-SWY_VERSION": "1.1",
  };
}
