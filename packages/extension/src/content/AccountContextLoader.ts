import { z } from "zod";
import {
  type AccountContext,
  ApiChangedError,
  type Banner,
  type BannerRegistry,
  NotLoggedInError,
} from "@smsmcp/shared";
import type { PageFetcher } from "./PageFetcher";

const USERINFO_PATH = "/bin/safeway/unified/userinfo";

/** Only these userinfo fields are read. Name, email, phone and addresses are never touched. */
const UserInfoSchema = z.object({
  shopStoreId: z.union([z.string(), z.number()]).transform(String),
  customerId: z.string().min(1),
  shopZipcode: z.string().min(1),
  preference: z.string().min(1),
  SWY_SHOP_TOKEN: z.string().min(1),
});

/** The site answers a logged-out visitor with userinfo that has no shopping token. */
const LoggedInSchema = z.object({ SWY_SHOP_TOKEN: z.string().min(1) });

const SERVICE_TYPES = ["DELIVERY", "PICKUP"];

/**
 * userinfo's preference is the site's last mode, not always a service type: after the coupons
 * page it says "J4U", which the cart service refuses with 400. The cart holds the same lines for
 * any service type, so anything else falls back to delivery.
 */
function serviceTypeOf(preference: string): string {
  return SERVICE_TYPES.includes(preference.toUpperCase()) ? preference : "DELIVERY";
}

const CouponClientSchema = z.object({ id: z.string().min(1), secret: z.string().min(1) });

export type CouponClient = { id: string; secret: string };
/** Asks the page for its public coupon client; null when it has none. */
export type CouponClientSource = () => Promise<CouponClient | null>;

export class AccountContextLoader {
  constructor(
    private readonly fetcher: PageFetcher,
    private readonly banners: BannerRegistry,
    private readonly host: string,
    private readonly couponClient: CouponClientSource,
  ) {}

  banner(): Banner {
    const banner = this.banners.forHost(this.host);
    if (!banner) throw new ApiChangedError("store site");
    return banner;
  }

  async load(): Promise<AccountContext> {
    const banner = this.banner();
    const url = new URL(USERINFO_PATH, banner.homeUrl);
    const reply = await this.fetcher.fetchJson({ method: "GET", url, headers: {} });
    if (reply.status === 401 || reply.status === 403) throw new NotLoggedInError(banner.homeUrl);
    if (reply.status !== 200) throw new ApiChangedError("account");
    if (!LoggedInSchema.safeParse(reply.body).success) throw new NotLoggedInError(banner.homeUrl);
    const info = UserInfoSchema.safeParse(reply.body);
    if (!info.success) throw new ApiChangedError("account");
    return {
      banner,
      storeId: info.data.shopStoreId,
      customerId: info.data.customerId,
      zipCode: info.data.shopZipcode,
      serviceType: serviceTypeOf(info.data.preference),
      shopToken: info.data.SWY_SHOP_TOKEN,
      couponClient: await this.loadCouponClient(),
    };
  }

  private async loadCouponClient(): Promise<CouponClient | null> {
    const client = CouponClientSchema.safeParse(await this.couponClient());
    return client.success ? { id: client.data.id, secret: client.data.secret } : null;
  }
}
