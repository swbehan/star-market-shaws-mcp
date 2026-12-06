import type { SiteRequest } from "./SiteRequest";

/** What an operation may ask the browser to do. The extension implements it; tests fake it. */
export interface OperationRuntime {
  fetchJson(request: SiteRequest): Promise<{ status: number; body: unknown }>;
  /** Loads the site's own search page and resolves with the reply to its search request. */
  loadSearchPage(url: URL, query: string): Promise<unknown>;
  /** Waits until another coupon may be clipped, so clips never go out in a burst. */
  pace(): Promise<void>;
}
