export type TabInfo = { id: number; url: string; active: boolean; lastAccessed: number };

/** The few tab abilities the background needs, so tests can use a fake instead of `chrome.tabs`. */
export interface TabsApi {
  list(): Promise<TabInfo[]>;
  openInBackground(url: string): Promise<number>;
  navigate(tabId: number, url: string): Promise<void>;
  waitUntilLoaded(tabId: number): Promise<void>;
  exists(tabId: number): Promise<boolean>;
  send(tabId: number, message: unknown): Promise<unknown>;
}
