import type { OperationRuntime, SiteRequest } from "@smsmcp/shared";

/** An OperationRuntime that replays canned replies and records what was asked of it. */
export class FakeRuntime implements OperationRuntime {
  readonly fetched: SiteRequest[] = [];
  readonly searchPages: { url: URL; query: string }[] = [];

  constructor(
    private readonly reply: { status: number; body: unknown } = { status: 200, body: {} },
    private readonly searchBody: unknown = {},
  ) {}

  async fetchJson(request: SiteRequest): Promise<{ status: number; body: unknown }> {
    this.fetched.push(request);
    return this.reply;
  }

  async loadSearchPage(url: URL, query: string): Promise<unknown> {
    this.searchPages.push({ url, query });
    return this.searchBody;
  }
}
