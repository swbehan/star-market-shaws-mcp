const SEARCH_PATH = "/abs/pub/xapi/pgmsearch/v1/search/products";

export type ObservedPage = {
  location: { origin: string };
  fetch: typeof fetch;
  postMessage: (message: unknown, targetOrigin: string) => void;
  XMLHttpRequest?: typeof XMLHttpRequest;
};

export type SearchReplyMessage = { source: "smsmcp-search"; query: string; body: unknown };

/**
 * Runs in the store page itself. Reads (never changes) the reply to the page's own search
 * request and hands it to the extension's content script.
 */
export class SearchResponseObserver {
  constructor(private readonly page: ObservedPage) {}

  install(): void {
    this.wrapFetch();
    this.wrapXhr();
  }

  private queryOf(url: string): string | null {
    const parsed = new URL(url, this.page.location.origin);
    return parsed.pathname === SEARCH_PATH ? parsed.searchParams.get("q") : null;
  }

  private report(query: string, body: unknown): void {
    const message: SearchReplyMessage = { source: "smsmcp-search", query, body };
    this.page.postMessage(message, this.page.location.origin);
  }

  private wrapFetch(): void {
    const original = this.page.fetch.bind(this.page);
    this.page.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
      const response = await original(input, init);
      const url = input instanceof Request ? input.url : String(input);
      const query = this.queryOf(url);
      if (query !== null)
        void response
          .clone()
          .json()
          .then(
            (body) => this.report(query, body),
            () => {},
          );
      return response;
    };
  }

  private wrapXhr(): void {
    const Xhr = this.page.XMLHttpRequest;
    if (!Xhr) return;
    const queryOf = (url: string) => this.queryOf(url);
    const reportXhr = (query: string, xhr: XMLHttpRequest) => this.reportXhr(query, xhr);
    const originalOpen = Xhr.prototype.open;
    Xhr.prototype.open = function (
      this: XMLHttpRequest,
      ...args: Parameters<XMLHttpRequest["open"]>
    ) {
      const query = queryOf(String(args[1]));
      if (query !== null) this.addEventListener("load", () => reportXhr(query, this));
      return originalOpen.apply(this, args);
    } as XMLHttpRequest["open"];
  }

  private reportXhr(query: string, xhr: XMLHttpRequest): void {
    try {
      const body: unknown =
        xhr.responseType === "json" ? xhr.response : JSON.parse(xhr.responseText);
      this.report(query, body);
    } catch {
      return;
    }
  }
}
