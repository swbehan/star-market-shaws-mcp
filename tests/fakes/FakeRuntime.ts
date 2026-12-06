import type { OperationRuntime, SiteRequest } from "@smsmcp/shared";

type Reply = { status: number; body: unknown };

/**
 * An OperationRuntime that replays canned replies and records what was asked of it.
 * Given a list, it serves the replies in order and repeats the last one.
 */
export class FakeRuntime implements OperationRuntime {
  readonly fetched: SiteRequest[] = [];
  readonly searchPages: { url: URL; query: string }[] = [];
  paced = 0;
  private readonly replies: Reply[];

  constructor(
    reply: Reply | Reply[] = { status: 200, body: {} },
    private readonly searchBody: unknown = {},
  ) {
    this.replies = Array.isArray(reply) ? reply : [reply];
  }

  async fetchJson(request: SiteRequest): Promise<Reply> {
    this.fetched.push(request);
    const index = Math.min(this.fetched.length, this.replies.length) - 1;
    return this.replies[index]!;
  }

  async pace(): Promise<void> {
    this.paced += 1;
  }

  async loadSearchPage(url: URL, query: string): Promise<unknown> {
    this.searchPages.push({ url, query });
    return this.searchBody;
  }
}
