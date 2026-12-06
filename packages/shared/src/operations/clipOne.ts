import { z } from "zod";
import type { ClipResult, Coupon } from "../domain/Coupon";
import { ApiChangedError } from "../errors/ApiChangedError";
import { NotLoggedInError } from "../errors/NotLoggedInError";
import { safeReason } from "../parsers/cartReply";
import { sitePgm } from "../parsers/couponProgram";
import type { AccountContext } from "./AccountContext";
import { j4uHeaders } from "./j4uHeaders";
import type { CartCallDeps } from "./sendCartRequest";
import type { SiteRequest } from "./SiteRequest";

const CLIP_PATH = "/abs/pub/web/j4u/api/offers/clip";
const ALREADY_CLIPPED = "EMJOC4007E";

/** Only status and the refusal are read; the reply's clip ids are account data and are dropped. */
const ClipReplySchema = z.object({
  items: z
    .array(
      z.object({
        status: z.number(),
        errorCd: z.string().optional().nullable(),
        errorMsg: z.string().optional().nullable(),
      }),
    )
    .min(1),
});
type ClipItem = z.infer<typeof ClipReplySchema>["items"][number];

function clipRequest(ctx: AccountContext, coupon: Coupon): SiteRequest {
  const url = new URL(CLIP_PATH, ctx.banner.homeUrl);
  url.searchParams.set("storeId", ctx.storeId);
  const item = { itemId: coupon.id, itemType: sitePgm(coupon.program) };
  const body = {
    items: [
      { clipType: "C", ...item },
      { clipType: "L", ...item },
    ],
  };
  return { method: "POST", url, headers: j4uHeaders(ctx, "clip"), body };
}

function outcomeOf(couponId: string, items: ClipItem[]): ClipResult {
  if (items.every((item) => item.status === 1)) return { couponId, outcome: "clipped" };
  if (items.some((item) => item.errorCd === ALREADY_CLIPPED))
    return { couponId, outcome: "already-clipped" };
  const refusal = items.find((item) => item.status === 0);
  if (!refusal) throw new ApiChangedError("clip");
  return { couponId, outcome: "refused", reason: safeReason(refusal.errorMsg) };
}

/** Clips one coupon to the account. The store answers 200 for a refusal too, so the items say which. */
export async function clipOne(
  deps: CartCallDeps,
  ctx: AccountContext,
  coupon: Coupon,
): Promise<ClipResult> {
  const request = clipRequest(ctx, coupon);
  deps.guard.check(ctx, request);
  const reply = await deps.runtime.fetchJson(request);
  if (reply.status === 401 || reply.status === 403) throw new NotLoggedInError(ctx.banner.homeUrl);
  if (reply.status < 200 || reply.status >= 300) throw new ApiChangedError("clip");
  const parsed = ClipReplySchema.safeParse(reply.body);
  if (!parsed.success) throw new ApiChangedError("clip");
  return outcomeOf(coupon.id, parsed.data.items);
}
