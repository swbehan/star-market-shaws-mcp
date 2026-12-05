import type { SearchReplyMessage } from "../page/SearchResponseObserver";

export type RelayWindow = {
  location: { origin: string };
  addEventListener: (type: "message", listener: (event: MessageEvent) => void) => void;
};

export type SearchReplyForBackground = { kind: "search-reply"; query: string; body: unknown };

/** Passes search replies reported by the page observer on to the background's search tab. */
export class SearchReplyRelay {
  constructor(
    private readonly win: RelayWindow,
    private readonly send: (message: SearchReplyForBackground) => void,
  ) {}

  install(): void {
    this.win.addEventListener("message", (event) => this.relay(event));
  }

  private relay(event: MessageEvent): void {
    if (event.source !== (this.win as unknown) || event.origin !== this.win.location.origin) return;
    const data = event.data as Partial<SearchReplyMessage> | null;
    if (data?.source !== "smsmcp-search" || typeof data.query !== "string") return;
    this.send({ kind: "search-reply", query: data.query, body: data.body });
  }
}
