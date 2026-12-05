import type { OperationRuntime, SiteRequest } from "@smsmcp/shared";
import type { PageFetcher } from "./PageFetcher";

export type SearchPageLoader = (url: URL, query: string) => Promise<unknown>;

/** The browser abilities operations use from a store tab: page fetches, and the background search tab. */
export class ContentRuntime implements OperationRuntime {
  constructor(
    private readonly fetcher: PageFetcher,
    private readonly searchPageLoader: SearchPageLoader,
  ) {}

  fetchJson(request: SiteRequest): Promise<{ status: number; body: unknown }> {
    return this.fetcher.fetchJson(request);
  }

  loadSearchPage(url: URL, query: string): Promise<unknown> {
    return this.searchPageLoader(url, query);
  }
}
