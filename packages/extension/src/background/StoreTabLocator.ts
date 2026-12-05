import type { BannerRegistry } from "@smsmcp/shared";
import type { TabInfo, TabsApi } from "./TabsApi";

/** Picks the store tab that runs direct calls: the user's own if one is open, else a background one. */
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
    if (best) return best.id;
    const defaultBanner = this.banners.all()[0]!;
    const id = await this.tabs.openInBackground(defaultBanner.homeUrl);
    await this.tabs.waitUntilLoaded(id);
    return id;
  }

  private isUsable(tab: TabInfo): boolean {
    if (tab.id === this.excludedTabId()) return false;
    const host = URL.canParse(tab.url) ? new URL(tab.url).host : "";
    return this.banners.forHost(host) !== null;
  }
}
