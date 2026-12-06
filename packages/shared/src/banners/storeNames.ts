import type { BannerRegistry } from "./BannerRegistry";

/** The store names for messages, such as "Star Market" or "Star Market/Shaw's". */
export function storeNames(banners: BannerRegistry): string {
  return banners
    .all()
    .map((banner) => banner.displayName)
    .join("/");
}
