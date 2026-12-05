import type { TabInfo, TabsApi } from "../../packages/extension/src/background/TabsApi";

/** In-memory tabs. Navigations and messages are recorded; message replies come from `onSend`. */
export class FakeTabs implements TabsApi {
  readonly opened: string[] = [];
  readonly navigations: { tabId: number; url: string }[] = [];
  readonly sent: { tabId: number; message: unknown }[] = [];
  failOpen = false;
  onSend: (tabId: number, message: unknown) => Promise<unknown> = async () => undefined;
  private nextId = 100;

  constructor(public tabs: TabInfo[] = []) {}

  async list(): Promise<TabInfo[]> {
    return this.tabs;
  }

  async openInBackground(url: string): Promise<number> {
    if (this.failOpen) throw new Error("tab closed");
    const id = this.nextId++;
    this.opened.push(url);
    this.tabs.push({ id, url, active: false, lastAccessed: 0 });
    return id;
  }

  async navigate(tabId: number, url: string): Promise<void> {
    this.navigations.push({ tabId, url });
  }

  async exists(tabId: number): Promise<boolean> {
    return this.tabs.some((tab) => tab.id === tabId);
  }

  send(tabId: number, message: unknown): Promise<unknown> {
    this.sent.push({ tabId, message });
    return this.onSend(tabId, message);
  }
}
