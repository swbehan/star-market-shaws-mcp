import type { SiteRequest } from "@smsmcp/shared";
import type { PageFetcher } from "../../packages/extension/src/content/PageFetcher";

/** Serves canned replies by URL path and records every request. */
export class FakePageFetcher implements PageFetcher {
  readonly requests: SiteRequest[] = [];

  constructor(private readonly replies: Record<string, { status: number; body: unknown }>) {}

  async fetchJson(request: SiteRequest): Promise<{ status: number; body: unknown }> {
    this.requests.push(request);
    return this.replies[request.url.pathname] ?? { status: 404, body: {} };
  }
}

export const USERINFO_PATH = "/bin/safeway/unified/userinfo";

export const LOGGED_IN_USERINFO = {
  status: 200,
  body: {
    shopStoreId: "9001",
    customerId: "555-000-1111",
    shopZipcode: "99999",
    preference: "DELIVERY",
    SWY_SHOP_TOKEN: "eyJfake.token.value",
    firstName: "Never Read",
    email: "never.read@example.com",
  },
};
