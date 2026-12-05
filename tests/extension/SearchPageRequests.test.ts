import { describe, expect, it } from "vitest";
import { BannerRegistry, StarMarketBanner } from "@smsmcp/shared";
import { SearchPageRequests } from "../../packages/extension/src/background/SearchPageRequests";
import { SearchTab } from "../../packages/extension/src/background/SearchTab";
import { FakeTabs } from "../fakes/FakeTabs";

const banners = new BannerRegistry([new StarMarketBanner()]);

describe("SearchPageRequests", () => {
  it("refuses to load pages outside the store sites", async () => {
    const tabs = new FakeTabs();
    const requests = new SearchPageRequests(new SearchTab(tabs, 50), banners);
    const reply = await requests.handle({
      kind: "load-search-page",
      url: "https://evil.example/search?q=x",
      query: "x",
    });
    expect(reply).toMatchObject({ ok: false, error: { code: "blocked-request" } });
    expect(tabs.opened).toEqual([]);
  });

  it("returns the search tab's reply", async () => {
    const tabs = new FakeTabs();
    const searchTab = new SearchTab(tabs, 1000);
    const requests = new SearchPageRequests(searchTab, banners);
    const pending = requests.handle({
      kind: "load-search-page",
      url: "https://www.starmarket.com/shop/search-results.html?q=milk",
      query: "milk",
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    searchTab.deliver(searchTab.id()!, "milk", { products: 1 });
    expect(await pending).toEqual({ ok: true, body: { products: 1 } });
  });

  it("turns a timeout into a changed-site error", async () => {
    const requests = new SearchPageRequests(new SearchTab(new FakeTabs(), 10), banners);
    const reply = await requests.handle({
      kind: "load-search-page",
      url: "https://www.starmarket.com/shop/search-results.html?q=x",
      query: "x",
    });
    expect(reply).toMatchObject({ ok: false, error: { code: "api-changed" } });
  });
});
