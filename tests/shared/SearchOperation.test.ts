import { describe, expect, it } from "vitest";
import { RequestGuard, SearchOperation } from "@smsmcp/shared";
import { shawsContext, starMarketContext } from "../fakes/accountContext";
import { FakeRuntime } from "../fakes/FakeRuntime";
import { fixture } from "../fakes/fixtures";

const operation = new SearchOperation(new RequestGuard());

describe("SearchOperation", () => {
  it("loads the site's own search page and returns the first results", async () => {
    const runtime = new FakeRuntime(undefined, fixture("search-bananas").response);
    const products = await operation.run(
      starMarketContext(),
      { query: "bananas", limit: 2 },
      runtime,
    );
    expect(products).toHaveLength(2);
    const page = runtime.searchPages[0]!;
    expect(page.query).toBe("bananas");
    expect(page.url.toString()).toBe(
      "https://www.starmarket.com/shop/search-results.html?q=bananas&tab=products",
    );
    expect(runtime.fetched).toHaveLength(0);
  });

  it("uses the Shaw's site for a Shaw's account", async () => {
    const runtime = new FakeRuntime(undefined, fixture("search-empty").response);
    await operation.run(shawsContext(), { query: "milk", limit: 10 }, runtime);
    expect(runtime.searchPages[0]!.url.host).toBe("www.shaws.com");
  });

  it("validates the query and limit", () => {
    expect(operation.paramsSchema.safeParse({ query: "  " }).success).toBe(false);
    expect(operation.paramsSchema.safeParse({ query: "milk", limit: 31 }).success).toBe(false);
    expect(operation.paramsSchema.parse({ query: " milk " })).toEqual({ query: "milk", limit: 10 });
  });
});
