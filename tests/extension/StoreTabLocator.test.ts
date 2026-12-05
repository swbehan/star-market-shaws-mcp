import { describe, expect, it } from "vitest";
import { BannerRegistry, ShawsBanner, StarMarketBanner } from "@smsmcp/shared";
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
    const id = await new StoreTabLocator(tabs, banners, () => 7).find();
    expect(id).not.toBe(7);
    expect(tabs.opened).toEqual(["https://www.starmarket.com/"]);
  });

  it("opens Star Market in the background when no store tab is open", async () => {
    const tabs = new FakeTabs([
      { id: 2, url: "https://news.example/", active: true, lastAccessed: 1 },
    ]);
    const id = await new StoreTabLocator(tabs, banners, () => null).find();
    expect(tabs.opened).toEqual(["https://www.starmarket.com/"]);
    expect(id).toBe(100);
  });
});
