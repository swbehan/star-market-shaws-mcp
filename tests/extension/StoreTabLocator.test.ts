import { describe, expect, it } from "vitest";
import { BannerRegistry, NoStoreTabError, ShawsBanner, StarMarketBanner } from "@smsmcp/shared";
import { StoreTabLocator } from "../../packages/extension/src/background/StoreTabLocator";
import { FakeTabs } from "../fakes/FakeTabs";

const banners = new BannerRegistry([new StarMarketBanner(), new ShawsBanner()]);

describe("StoreTabLocator", () => {
  it("prefers the active store tab, then the most recently used one", async () => {
    const tabs = new FakeTabs([
      { id: 1, url: "https://www.starmarket.com/shop", active: false, lastAccessed: 50 },
      { id: 2, url: "https://news.example/", active: true, lastAccessed: 99 },
      { id: 3, url: "https://www.shaws.com/", active: false, lastAccessed: 80 },
    ]);
    expect(await new StoreTabLocator(tabs, banners, () => null).find()).toBe(3);
    tabs.tabs[0]!.active = true;
    expect(await new StoreTabLocator(tabs, banners, () => null).find()).toBe(1);
  });

  it("never uses the extension's own search tab", async () => {
    const tabs = new FakeTabs([
      {
        id: 7,
        url: "https://www.starmarket.com/shop/search-results.html",
        active: true,
        lastAccessed: 1,
      },
    ]);
    await expect(new StoreTabLocator(tabs, banners, () => 7).find()).rejects.toThrow(
      NoStoreTabError,
    );
  });

  it("skips a pinned search tab left over from an earlier session", async () => {
    const tabs = new FakeTabs([
      {
        id: 8,
        url: "https://www.starmarket.com/shop/search-results.html?q=milk",
        active: true,
        lastAccessed: 9,
        pinned: true,
      },
      { id: 3, url: "https://www.shaws.com/", active: false, lastAccessed: 1 },
    ]);
    expect(await new StoreTabLocator(tabs, banners, () => null).find()).toBe(3);
  });

  it("asks for a store tab instead of guessing which store when none is open", async () => {
    const tabs = new FakeTabs([
      { id: 2, url: "https://news.example/", active: true, lastAccessed: 1 },
    ]);
    await expect(new StoreTabLocator(tabs, banners, () => null).find()).rejects.toThrow(
      NoStoreTabError,
    );
    expect(tabs.opened).toEqual([]);
  });
});
