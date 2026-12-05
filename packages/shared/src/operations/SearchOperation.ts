import { z } from "zod";
import type { Product } from "../domain/Product";
import type { RequestGuard } from "../guard/RequestGuard";
import { searchResults } from "../parsers/searchResults";
import type { AccountContext } from "./AccountContext";
import type { Operation } from "./Operation";
import type { OperationRuntime } from "./OperationRuntime";

const ParamsSchema = z.strictObject({
  query: z.string().trim().min(1, "query is empty").max(100),
  limit: z.number().int().min(1).max(30).default(10),
});
type Params = z.infer<typeof ParamsSchema>;

/**
 * Searches through the site's own search page. The site checks a request id its page code
 * computes, so we let the page make the request and read its reply instead of calling it.
 */
export class SearchOperation implements Operation<Params, Product[]> {
  readonly name = "search";
  readonly paramsSchema: z.ZodType<Params> = ParamsSchema;

  constructor(private readonly guard: RequestGuard) {}

  async run(ctx: AccountContext, params: Params, runtime: OperationRuntime): Promise<Product[]> {
    const url = new URL("/shop/search-results.html", ctx.banner.homeUrl);
    url.searchParams.set("q", params.query);
    url.searchParams.set("tab", "products");
    this.guard.check(ctx, { method: "GET", url, headers: {} });
    const reply = await runtime.loadSearchPage(url, params.query);
    return searchResults(reply).slice(0, params.limit);
  }
}
