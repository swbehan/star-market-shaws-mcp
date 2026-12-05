import { BannerRegistry } from "./BannerRegistry";
import { ShawsBanner } from "./ShawsBanner";
import { StarMarketBanner } from "./StarMarketBanner";

/** The stores this project supports. A new store is one more entry here. */
export function supportedBanners(): BannerRegistry {
  return new BannerRegistry([new StarMarketBanner(), new ShawsBanner()]);
}
