import {
  ApiChangedError,
  type BannerRegistry,
  BlockedRequestError,
  StoreMcpError,
} from "@smsmcp/shared";
import type { SearchTab } from "./SearchTab";

export type SearchPageRequest = { kind: "load-search-page"; url: string; query: string };
export type SearchPageReply =
  { ok: true; body: unknown } | { ok: false; error: { code: string; detail?: string } };

/** Serves content scripts' requests to run a search in the extension's own search tab. */
export class SearchPageRequests {
  constructor(
    private readonly searchTab: SearchTab,
    private readonly banners: BannerRegistry,
  ) {}

  async handle(request: SearchPageRequest): Promise<SearchPageReply> {
    try {
      const url = new URL(request.url);
      if (!this.banners.forHost(url.host)) throw new BlockedRequestError(url.origin);
      return { ok: true, body: await this.searchTab.load(url, request.query) };
    } catch (error) {
      const known = error instanceof StoreMcpError ? error : new ApiChangedError("search");
      return { ok: false, error: known.toWire() };
    }
  }
}
