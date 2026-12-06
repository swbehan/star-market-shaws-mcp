import type { OperationRuntime, SiteRequest } from "@smsmcp/shared";
import type { PageFetcher } from "./PageFetcher";
import type { RateLimiter } from "./RateLimiter";

export type SearchPageLoader = (url: URL, query: string) => Promise<unknown>;

/**
 * The browser abilities operations use from a store tab: page fetches, the background search
 * tab, and the clip pacer (its own limiter, apart from the one every request waits for).
 */
export class ContentRuntime implements OperationRuntime {
  constructor(
    private readonly fetcher: PageFetcher,
    private readonly searchPageLoader: SearchPageLoader,
    private readonly clipPacer: RateLimiter,
  ) {}

  fetchJson(request: SiteRequest): Promise<{ status: number; body: unknown }> {
    return this.fetcher.fetchJson(request);
  }

  loadSearchPage(url: URL, query: string): Promise<unknown> {
    return this.searchPageLoader(url, query);
  }

  pace(): Promise<void> {
    return this.clipPacer.wait();
  }
}
