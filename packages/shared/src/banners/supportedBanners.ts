import { BannerRegistry } from "./BannerRegistry";
import { ShawsBanner } from "./ShawsBanner";
import { StarMarketBanner } from "./StarMarketBanner";

/** Every banner the code knows, enabled or not. For tests and for ids that may already be stored. */
export function allBanners(): BannerRegistry {
  return new BannerRegistry([new StarMarketBanner(), new ShawsBanner()]);
}

/** The stores this release works with. Turning one on is its `enabled` flag. */
export function supportedBanners(): BannerRegistry {
  return new BannerRegistry(
    allBanners()
      .all()
      .filter((banner) => banner.enabled),
  );
}
