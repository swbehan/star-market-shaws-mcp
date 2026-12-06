import type { TabInfo, TabsApi } from "./TabsApi";

export class ChromeTabsApi implements TabsApi {
  /** Matching the host permissions lets us read store tab URLs without the broad "tabs" permission. */
  constructor(private readonly storeTabPatterns: string[]) {}

  async list(): Promise<TabInfo[]> {
    const tabs = await chrome.tabs.query({ url: this.storeTabPatterns });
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
