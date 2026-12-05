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
  SWY_SHOP_TOKEN: z.string().min(1),
});

export class AccountContextLoader {
  constructor(
    private readonly fetcher: PageFetcher,
    private readonly banners: BannerRegistry,
    private readonly host: string,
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
    const info = UserInfoSchema.safeParse(reply.status === 200 ? reply.body : null);
    if (!info.success) throw new NotLoggedInError(banner.homeUrl);
    return {
      banner,
      storeId: info.data.shopStoreId,
      customerId: info.data.customerId,
      zipCode: info.data.shopZipcode,
      shopToken: info.data.SWY_SHOP_TOKEN,
    };
  }
}
