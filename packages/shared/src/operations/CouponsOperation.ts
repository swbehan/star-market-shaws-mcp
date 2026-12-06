import { z } from "zod";
import type { Coupon } from "../domain/Coupon";
import { couponsFromGallery } from "../parsers/couponsFromGallery";
import type { AccountContext } from "./AccountContext";
import { DirectOperation } from "./DirectOperation";
import { j4uHeaders } from "./j4uHeaders";
import type { SiteRequest } from "./SiteRequest";

const ParamsSchema = z.strictObject({
  query: z.string().trim().min(1, "query is empty").max(100).optional(),
});
type Params = z.infer<typeof ParamsSchema>;

const GALLERY_PATH = "/abs/pub/xapi/offers/companiongalleryoffer";

/** The store's whole coupon list for the account, optionally narrowed by a word or two. */
export class CouponsOperation extends DirectOperation<Params, Coupon[]> {
  readonly name = "coupons";
  readonly paramsSchema: z.ZodType<Params> = ParamsSchema;

  protected build(ctx: AccountContext): SiteRequest {
    const url = new URL(GALLERY_PATH, ctx.banner.homeUrl);
    url.searchParams.set("storeId", ctx.storeId);
    url.searchParams.set("rand", String(Date.now()));
    url.searchParams.set("includeRedmBonusPathFPOffers", "true");
    return { method: "GET", url, headers: j4uHeaders(ctx, "list") };
  }

  protected parse(body: unknown, params: Params): Coupon[] {
    const coupons = couponsFromGallery(body);
    const query = params.query?.toLowerCase();
    if (!query) return coupons;
    return coupons.filter((coupon) =>
      [coupon.name, coupon.description, coupon.value ?? ""].some((text) =>
        text.toLowerCase().includes(query),
      ),
    );
  }
}
