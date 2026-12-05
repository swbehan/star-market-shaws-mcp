import { ApiChangedError } from "@smsmcp/shared";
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
    if (this.pending.query.toLowerCase() !== query.trim().toLowerCase()) return;
    this.pending.resolve(body);
  }

  private async loadNow(url: URL, query: string): Promise<unknown> {
    const reply = this.waitForReply(query);
    if (this.tabId !== null && (await this.tabs.exists(this.tabId))) {
      await this.tabs.navigate(this.tabId, url.toString());
    } else {
      this.tabId = await this.tabs.openInBackground(url.toString());
    }
    return reply;
  }

  private waitForReply(query: string): Promise<unknown> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => finish(() => reject(new ApiChangedError("search"))),
        this.timeoutMs,
      );
      const finish = (settle: () => void) => {
        clearTimeout(timer);
        this.pending = null;
        settle();
      };
      this.pending = {
        query: query.trim().toLowerCase(),
        resolve: (body) => finish(() => resolve(body)),
        reject: (error) => finish(() => reject(error)),
      };
    });
  }
}
