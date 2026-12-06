import { describe, expect, it } from "vitest";
import {
  ApiChangedError,
  BannerRegistry,
  NotLoggedInError,
  ShawsBanner,
  StarMarketBanner,
} from "@smsmcp/shared";
import { AccountContextLoader } from "../../packages/extension/src/content/AccountContextLoader";
import { FAKE_COUPON_CLIENT } from "../fakes/accountContext";
import { FakePageFetcher, LOGGED_IN_USERINFO, USERINFO_PATH } from "../fakes/FakePageFetcher";

const banners = new BannerRegistry([new StarMarketBanner(), new ShawsBanner()]);
const noClient = async () => null;
const loggedIn = () => new FakePageFetcher({ [USERINFO_PATH]: LOGGED_IN_USERINFO });

describe("AccountContextLoader", () => {
  it("reads the store, account ids and login token from the site's userinfo", async () => {
    const loader = new AccountContextLoader(
      new FakePageFetcher({ [USERINFO_PATH]: LOGGED_IN_USERINFO }),
      banners,
      "www.shaws.com",
      noClient,
    );
    const ctx = await loader.load();
    expect(ctx).toMatchObject({
      storeId: "9001",
      customerId: "555-000-1111",
      zipCode: "99999",
      shopToken: "eyJfake.token.value",
      serviceType: "DELIVERY",
    });
    expect(ctx.banner.id).toBe("shaws");
    expect(JSON.stringify(Object.keys(ctx))).not.toContain("email");
  });

  it("calls the logged-out case what it is", async () => {
    const loggedOut = { status: 200, body: { shopStoreId: "9001" } };
    const loader = new AccountContextLoader(
      new FakePageFetcher({ [USERINFO_PATH]: loggedOut }),
      banners,
      "www.starmarket.com",
      noClient,
    );
    await expect(loader.load()).rejects.toThrow(NotLoggedInError);
  });

  it("treats a refused userinfo call as logged out", async () => {
    const refused = { status: 401, body: {} };
    const loader = new AccountContextLoader(
      new FakePageFetcher({ [USERINFO_PATH]: refused }),
      banners,
      "www.starmarket.com",
      noClient,
    );
    await expect(loader.load()).rejects.toThrow(NotLoggedInError);
  });

  it("calls a missing or broken userinfo a changed site, not a logout", async () => {
    const missing = new AccountContextLoader(
      new FakePageFetcher({}),
      banners,
      "www.starmarket.com",
      noClient,
    );
    await expect(missing.load()).rejects.toThrow(ApiChangedError);
    const renamed = { status: 200, body: { shopStoreId: "9001", SWY_SHOP_TOKEN: "eyJfake" } };
    const changed = new AccountContextLoader(
      new FakePageFetcher({ [USERINFO_PATH]: renamed }),
      banners,
      "www.starmarket.com",
      noClient,
    );
    await expect(changed.load()).rejects.toThrow(ApiChangedError);
  });
});

describe("AccountContextLoader service type", () => {
  const withPreference = (preference: string) =>
    new AccountContextLoader(
      new FakePageFetcher({
        [USERINFO_PATH]: { status: 200, body: { ...LOGGED_IN_USERINFO.body, preference } },
      }),
      banners,
      "www.starmarket.com",
      noClient,
    );

  it("keeps a delivery or pickup choice as the site reports it", async () => {
    expect((await withPreference("PICKUP").load()).serviceType).toBe("PICKUP");
    expect((await withPreference("DELIVERY").load()).serviceType).toBe("DELIVERY");
  });

  it("falls back to delivery when the preference is a site mode, not a service type", async () => {
    // After the coupons page, userinfo says "J4U", and the cart service answers that with 400.
    expect((await withPreference("J4U").load()).serviceType).toBe("DELIVERY");
  });

  it("calls a missing delivery or pickup choice a changed site", async () => {
    const body: Record<string, unknown> = { ...LOGGED_IN_USERINFO.body };
    delete body.preference;
    const loader = new AccountContextLoader(
      new FakePageFetcher({ [USERINFO_PATH]: { status: 200, body } }),
      banners,
      "www.starmarket.com",
      noClient,
    );
    await expect(loader.load()).rejects.toThrow(ApiChangedError);
  });
});

describe("AccountContextLoader coupon client", () => {
  it("adds the page's coupon client to the context", async () => {
    const client = async () => ({ ...FAKE_COUPON_CLIENT });
    const loader = new AccountContextLoader(loggedIn(), banners, "www.starmarket.com", client);
    expect((await loader.load()).couponClient).toEqual(FAKE_COUPON_CLIENT);
  });

  it("leaves it out when the page has none or an empty one", async () => {
    const answers = [null, { id: "", secret: "x" }, { id: "x", secret: "" }];
    for (const answer of answers) {
      const loader = new AccountContextLoader(
        loggedIn(),
        banners,
        "www.starmarket.com",
        async () => answer,
      );
      expect((await loader.load()).couponClient).toBeNull();
    }
  });
});
