import { type BannerRegistry, NoStoreTabError } from "@smsmcp/shared";
import { isSearchTab } from "./isSearchTab";
import type { TabInfo, TabsApi } from "./TabsApi";

/**
 * Picks the user's store tab for direct calls. It never opens one: which store the user shops
 * at is theirs to show, by having that site open.
 */
export class StoreTabLocator {
  constructor(
    private readonly tabs: TabsApi,
    private readonly banners: BannerRegistry,
    private readonly excludedTabId: () => number | null,
  ) {}

  async find(): Promise<number> {
    const candidates = (await this.tabs.list()).filter((tab) => this.isUsable(tab));
    candidates.sort(
      (a, b) => Number(b.active) - Number(a.active) || b.lastAccessed - a.lastAccessed,
    );
    const best = candidates[0];
    if (!best) throw new NoStoreTabError(this.banners.all().map((banner) => banner.homeUrl));
    return best.id;
  }

  private isUsable(tab: TabInfo): boolean {
    if (tab.id === this.excludedTabId() || isSearchTab(tab)) return false;
    const host = URL.canParse(tab.url) ? new URL(tab.url).host : "";
    return this.banners.forHost(host) !== null;
  }
}
