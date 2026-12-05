import type { SiteRequest } from "@smsmcp/shared";

/** Sends one request from the store page, with the user's own session. */
export interface PageFetcher {
  fetchJson(request: SiteRequest): Promise<{ status: number; body: unknown }>;
}
