import type { SiteRequest } from "@smsmcp/shared";
import type { PageFetcher } from "./PageFetcher";

export class SameOriginPageFetcher implements PageFetcher {
  async fetchJson(request: SiteRequest): Promise<{ status: number; body: unknown }> {
    const hasBody = request.body !== undefined;
    const response = await fetch(request.url, {
      method: request.method,
      credentials: "include",
      headers: {
        accept: "application/json, text/plain, */*",
        ...(hasBody ? { "content-type": "application/json" } : {}),
        ...request.headers,
      },
      body: hasBody ? JSON.stringify(request.body) : undefined,
    });
    const body: unknown = await response.json().catch(() => null);
    return { status: response.status, body };
  }
}
