import { describe, expect, it } from "vitest";
import {
  BannerRegistry,
  CartSchema,
  CouponsOperation,
  GetCartOperation,
  OperationRegistry,
  ProductOperation,
  RequestGuard,
  SearchOperation,
  ShawsBanner,
  StarMarketBanner,
} from "@smsmcp/shared";
import { AccountContextLoader } from "../../packages/extension/src/content/AccountContextLoader";
import { ContentMain } from "../../packages/extension/src/content/ContentMain";
import { ContentRuntime } from "../../packages/extension/src/content/ContentRuntime";
import { RateLimiter } from "../../packages/extension/src/content/RateLimiter";
import { FAKE_COUPON_CLIENT } from "../fakes/accountContext";
import { FakePageFetcher, LOGGED_IN_USERINFO, USERINFO_PATH } from "../fakes/FakePageFetcher";
import { fixture } from "../fakes/fixtures";

const banners = new BannerRegistry([new StarMarketBanner(), new ShawsBanner()]);
const guard = new RequestGuard();

function contentMain(
  replies: Record<string, { status: number; body: unknown }>,
  searchBody: unknown = {},
) {
  const fetcher = new FakePageFetcher(replies);
  const runtime = new ContentRuntime(fetcher, async () => searchBody, new RateLimiter(0));
  return new ContentMain({
    operations: new OperationRegistry([
      new ProductOperation(guard),
      new SearchOperation(guard),
      new GetCartOperation(guard),
      new CouponsOperation(guard),
    ]),
    contexts: new AccountContextLoader(fetcher, banners, "www.starmarket.com", async () => ({
      ...FAKE_COUPON_CLIENT,
    })),
    runtime,
    limiter: new RateLimiter(0),
    storeLocation: () => ({ town: "Exampletown" }),
  });
}

const loggedIn = { [USERINFO_PATH]: LOGGED_IN_USERINFO };
const loggedOut = { [USERINFO_PATH]: { status: 200, body: { shopStoreId: "9001" } } };

describe("ContentMain", () => {
  it("reads the cart and returns no account details", async () => {
    const main = contentMain({
      ...loggedIn,
      "/abs/pub/erums/cartservice/api/v2/cart/customer/555-000-1111": {
        status: 200,
        body: fixture("cart-get").response,
      },
    });
    const reply = await main.handle({ id: "9", operation: "cart", params: {} });
    expect(reply.ok).toBe(true);
    if (reply.ok) expect(CartSchema.parse(reply.data).lines).toHaveLength(2);
    for (const secret of ["555-000-1111", "99999", "eyJfake.token.value"])
      expect(JSON.stringify(reply)).not.toContain(secret);
  });

  it("lists coupons and returns no account details or coupon client", async () => {
    const main = contentMain({
      ...loggedIn,
      "/abs/pub/xapi/offers/companiongalleryoffer": {
        status: 200,
        body: fixture("coupons-gallery").response,
      },
    });
    const reply = await main.handle({ id: "10", operation: "coupons", params: {} });
    expect(reply.ok && Array.isArray(reply.data) && reply.data.length).toBe(10);
    for (const secret of ["555-000-1111", "eyJfake", ...Object.values(FAKE_COUPON_CLIENT)])
      expect(JSON.stringify(reply)).not.toContain(secret);
  });

  it("runs a product lookup and returns only product data", async () => {
    const main = contentMain({
      ...loggedIn,
      "/abs/pub/xapi/product/v2/pdpdata": { status: 200, body: fixture("product").response },
    });
    const reply = await main.handle({
      id: "1",
      operation: "product",
      params: { productId: "970004172" },
    });
    expect(reply).toMatchObject({ id: "1", ok: true, data: { id: "970004172", price: 7.49 } });
  });

  it("runs a search through the search page", async () => {
    const main = contentMain(loggedIn, fixture("search-bananas").response);
    const reply = await main.handle({
      id: "2",
      operation: "search",
      params: { query: "bananas", limit: 3 },
    });
    expect(reply.ok && Array.isArray(reply.data) && reply.data.length).toBe(3);
  });

  it("never lets account details into a reply", async () => {
    const main = contentMain(loggedIn, fixture("search-bananas").response);
    const replies = [
      await main.handle({ id: "3", operation: "search", params: { query: "bananas" } }),
      await main.handle({ id: "4", operation: "connection", params: {} }),
    ];
    const wire = JSON.stringify(replies);
    for (const secret of ["555-000-1111", "99999", "eyJfake", "never.read"])
      expect(wire).not.toContain(secret);
  });

  it("reports connection details", async () => {
    const reply = await contentMain(loggedIn).handle({
      id: "5",
      operation: "connection",
      params: {},
    });
    expect(reply).toEqual({
      id: "5",
      ok: true,
      data: {
        connected: true,
        banner: "starmarket",
        storeName: "Star Market",
        storeTown: "Exampletown",
        loggedIn: true,
      },
    });
  });

  it("reports a logged-out connection without failing", async () => {
    const reply = await contentMain(loggedOut).handle({
      id: "6",
      operation: "connection",
      params: {},
    });
    expect(reply).toMatchObject({
      ok: true,
      data: { connected: true, loggedIn: false, banner: "starmarket" },
    });
  });

  it("turns bad params into an invalid-input error", async () => {
    const reply = await contentMain(loggedIn).handle({
      id: "7",
      operation: "search",
      params: { query: "" },
    });
    expect(reply).toMatchObject({ ok: false, error: { code: "invalid-input" } });
  });

  it("turns a logged-out search into a not-logged-in error", async () => {
    const reply = await contentMain(loggedOut).handle({
      id: "8",
      operation: "search",
      params: { query: "milk" },
    });
    expect(reply).toMatchObject({ ok: false, error: { code: "not-logged-in" } });
  });
});
