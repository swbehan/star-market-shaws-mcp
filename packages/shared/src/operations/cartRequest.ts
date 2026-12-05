import type { AccountContext } from "./AccountContext";
import type { SiteRequest } from "./SiteRequest";

const CART_PATH = "/abs/pub/erums/cartservice/api/v2/cart";
/** The cart service's public key from the site's page config (not personal). */
const CART_SUBSCRIPTION_KEY = "ce4dc2965ed34e6288cdad05f2ef2ed2";

/** A call to the site's cart service for the logged-in account. Account values go to the site only. */
export function cartRequest(
  ctx: AccountContext,
  method: SiteRequest["method"],
  path: "customer" | "items",
  body: object,
): SiteRequest {
  const suffix = path === "customer" ? `customer/${ctx.customerId}` : "items";
  const url = new URL(`${CART_PATH}/${suffix}`, ctx.banner.homeUrl);
  const query = {
    storeId: ctx.storeId,
    serviceType: ctx.serviceType,
    zipCode: ctx.zipCode,
    cartCategoryList: "1P,3P_MARKETPLACE,1P_Wine",
  };
  Object.entries(query).forEach(([key, value]) => url.searchParams.set(key, value));
  return {
    method,
    url,
    headers: {
      Authorization: `Bearer ${ctx.shopToken}`,
      "ocp-apim-subscription-key": CART_SUBSCRIPTION_KEY,
    },
    body: { preferenceList: [{ cartCategory: "1P_WINE" }], ...body },
  };
}
