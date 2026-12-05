import { describe, expect, it } from "vitest";
import {
  ApiChangedError,
  BannerRegistry,
  NotLoggedInError,
  ShawsBanner,
  StarMarketBanner,
} from "@smsmcp/shared";
import { AccountContextLoader } from "../../packages/extension/src/content/AccountContextLoader";
import { FakePageFetcher, LOGGED_IN_USERINFO, USERINFO_PATH } from "../fakes/FakePageFetcher";

const banners = new BannerRegistry([new StarMarketBanner(), new ShawsBanner()]);

describe("AccountContextLoader", () => {
  it("reads the store, account ids and login token from the site's userinfo", async () => {
    const loader = new AccountContextLoader(
      new FakePageFetcher({ [USERINFO_PATH]: LOGGED_IN_USERINFO }),
      banners,
      "www.shaws.com",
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
    );
    await expect(loader.load()).rejects.toThrow(NotLoggedInError);
  });

  it("treats a refused userinfo call as logged out", async () => {
    const refused = { status: 401, body: {} };
    const loader = new AccountContextLoader(
      new FakePageFetcher({ [USERINFO_PATH]: refused }),
      banners,
      "www.starmarket.com",
    );
    await expect(loader.load()).rejects.toThrow(NotLoggedInError);
  });

  it("calls a missing or broken userinfo a changed site, not a logout", async () => {
    const missing = new AccountContextLoader(
      new FakePageFetcher({}),
      banners,
      "www.starmarket.com",
    );
    await expect(missing.load()).rejects.toThrow(ApiChangedError);
    const renamed = { status: 200, body: { shopStoreId: "9001", SWY_SHOP_TOKEN: "eyJfake" } };
    const changed = new AccountContextLoader(
      new FakePageFetcher({ [USERINFO_PATH]: renamed }),
      banners,
      "www.starmarket.com",
    );
    await expect(changed.load()).rejects.toThrow(ApiChangedError);
  });
});

describe("AccountContextLoader service type", () => {
  it("calls a missing delivery or pickup choice a changed site", async () => {
    const body: Record<string, unknown> = { ...LOGGED_IN_USERINFO.body };
    delete body.preference;
    const loader = new AccountContextLoader(
      new FakePageFetcher({ [USERINFO_PATH]: { status: 200, body } }),
      banners,
      "www.starmarket.com",
    );
    await expect(loader.load()).rejects.toThrow(ApiChangedError);
  });
});
