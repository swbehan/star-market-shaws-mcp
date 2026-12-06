import {
  ClipOperation,
  CouponsOperation,
  ProductCouponsOperation,
  RequestGuard,
} from "@smsmcp/shared";
import { fixture } from "./fixtures";

/** A clip operation and the recorded replies its tests share. */
const guard = new RequestGuard();
export const clip = new ClipOperation(
  guard,
  new CouponsOperation(guard),
  new ProductCouponsOperation(guard),
);
export const ok = (body: unknown) => ({ status: 200, body });

/** The coupon linked to the Tyson strips (960081622) in products-by-bpn-offers.json. */
export const LINKED = "95462954";
/** A coupon in the gallery that covers nothing in the cart. */
export const UNLINKED = "40226653";
export const CART = ok(fixture("cart-coupon-unclipped").response);
export const OFFERS = ok(fixture("products-by-bpn-offers").response);
export const CLIP_PATH = "/abs/pub/web/j4u/api/offers/clip";

type GalleryBody = { companionGalleryOffer: Record<string, Record<string, unknown>> };

export function gallery(linkedStatus: "U" | "C") {
  const body = structuredClone(fixture("coupons-gallery").response) as GalleryBody;
  body.companionGalleryOffer[LINKED] = {
    offerId: LINKED,
    name: "Tyson",
    description: "Any Tyson Frozen Chicken Strips",
    offerPgm: "PD",
    offerPrice: "$8.09 Each",
    status: linkedStatus,
    endDate: "1799942400000",
  };
  return ok(body);
}
