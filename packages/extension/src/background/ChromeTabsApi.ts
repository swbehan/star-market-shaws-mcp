import type { TabInfo, TabsApi } from "./TabsApi";

/** Matching the host permissions lets us read store tab URLs without the broad "tabs" permission. */
const STORE_TAB_PATTERNS = ["https://www.starmarket.com/*", "https://www.shaws.com/*"];

export class ChromeTabsApi implements TabsApi {
  async list(): Promise<TabInfo[]> {
    const tabs = await chrome.tabs.query({ url: STORE_TAB_PATTERNS });
    return tabs
      .filter((tab) => tab.id !== undefined && tab.url)
      .map((tab) => ({
        id: tab.id!,
        url: tab.url!,
        active: tab.active,
        lastAccessed: tab.lastAccessed ?? 0,
        pinned: tab.pinned,
      }));
  }

  async openInBackground(url: string): Promise<number> {
    const tab = await chrome.tabs.create({ url, active: false, pinned: true });
    return tab.id!;
  }

  async navigate(tabId: number, url: string): Promise<void> {
    await chrome.tabs.update(tabId, { url });
  }

  async exists(tabId: number): Promise<boolean> {
    return chrome.tabs.get(tabId).then(
      () => true,
      () => false,
    );
  }

  send(tabId: number, message: unknown): Promise<unknown> {
    return chrome.tabs.sendMessage(tabId, message);
  }
}
