import { ApiChangedError } from "@smsmcp/shared";
import { isSearchTab } from "./isSearchTab";
import type { TabsApi } from "./TabsApi";

type Pending = { query: string; resolve: (body: unknown) => void; reject: (error: Error) => void };

/**
 * The extension's own background tab for searches. It loads the site's search page and waits
 * for the page's own search reply. One search at a time.
 */
export class SearchTab {
  private tabId: number | null = null;
  private pending: Pending | null = null;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly tabs: TabsApi,
    private readonly timeoutMs = 15_000,
  ) {}

  id(): number | null {
    return this.tabId;
  }

  load(url: URL, query: string): Promise<unknown> {
    const run = this.queue.then(() => this.loadNow(url, query));
    this.queue = run.catch(() => undefined);
    return run;
  }

  /** Called with each search reply a store page reports. Only replies from our tab, for our query, count. */
  deliver(fromTabId: number, query: string, body: unknown): void {
    if (fromTabId !== this.tabId || !this.pending) return;
    if (this.pending.query !== query.trim().toLowerCase()) return;
    this.pending.resolve(body);
  }

  private async loadNow(url: URL, query: string): Promise<unknown> {
    const reply = this.waitForReply(query);
    try {
      await this.show(url.toString());
    } catch (error) {
      this.pending?.reject(error as Error);
    }
    return reply;
  }

  private async show(url: string): Promise<void> {
    const tabId = await this.reusableTab();
    if (tabId !== null) return this.tabs.navigate(tabId, url);
    this.tabId = await this.tabs.openInBackground(url);
  }

  private async reusableTab(): Promise<number | null> {
    if (this.tabId !== null && (await this.tabs.exists(this.tabId))) return this.tabId;
    const leftover = (await this.tabs.list()).find(isSearchTab);
    this.tabId = leftover?.id ?? null;
    return this.tabId;
  }

  private waitForReply(query: string): Promise<unknown> {
    return new Promise((resolve, reject) => {
      const finish = (settle: () => void) => {
        clearTimeout(timer);
        if (this.pending === entry) this.pending = null;
        settle();
      };
      const entry: Pending = {
        query: query.trim().toLowerCase(),
        resolve: (body) => finish(() => resolve(body)),
        reject: (error) => finish(() => reject(error)),
      };
      const timer = setTimeout(() => entry.reject(new ApiChangedError("search")), this.timeoutMs);
      this.pending = entry;
    });
  }
}
