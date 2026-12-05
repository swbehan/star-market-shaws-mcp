import { describe, expect, it } from "vitest";
import { ApiChangedError } from "@smsmcp/shared";
import { SearchTab } from "../../packages/extension/src/background/SearchTab";
import { FakeTabs } from "../fakes/FakeTabs";

const url = (q: string) =>
  new URL(`https://www.starmarket.com/shop/search-results.html?q=${q}&tab=products`);
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("SearchTab", () => {
  it("opens its own tab, then resolves with the reply for that search", async () => {
    const tabs = new FakeTabs();
    const searchTab = new SearchTab(tabs, 1000);
    const pending = searchTab.load(url("milk"), "milk");
    await tick();
    expect(tabs.opened).toEqual([url("milk").toString()]);
    const tabId = searchTab.id()!;
    searchTab.deliver(tabId, "eggs", { wrong: true });
    searchTab.deliver(tabId, "milk", { right: true });
    await expect(pending).resolves.toEqual({ right: true });
  });

  it("ignores replies from other tabs", async () => {
    const searchTab = new SearchTab(new FakeTabs(), 50);
    const pending = searchTab.load(url("milk"), "milk");
    await tick();
    searchTab.deliver(999, "milk", { fromUserTab: true });
    await expect(pending).rejects.toThrow(ApiChangedError);
  });

  it("reuses its tab and runs searches one after the other", async () => {
    const tabs = new FakeTabs();
    const searchTab = new SearchTab(tabs, 1000);
    const first = searchTab.load(url("milk"), "milk");
    const second = searchTab.load(url("eggs"), "eggs");
    await tick();
    searchTab.deliver(searchTab.id()!, "milk", 1);
    await first;
    await tick();
    expect(tabs.navigations).toEqual([{ tabId: searchTab.id(), url: url("eggs").toString() }]);
    searchTab.deliver(searchTab.id()!, "eggs", 2);
    await expect(second).resolves.toBe(2);
    expect(tabs.opened).toHaveLength(1);
  });

  it("times out as a changed site", async () => {
    const searchTab = new SearchTab(new FakeTabs(), 20);
    await expect(searchTab.load(url("milk"), "milk")).rejects.toThrow(ApiChangedError);
  });

  it("fails a search whose tab can't open, without disturbing the next one", async () => {
    const tabs = new FakeTabs();
    tabs.failOpen = true;
    const searchTab = new SearchTab(tabs, 30);
    await expect(searchTab.load(url("milk"), "milk")).rejects.toThrow("tab closed");
    tabs.failOpen = false;
    await new Promise((resolve) => setTimeout(resolve, 15));
    const second = searchTab.load(url("eggs"), "eggs");
    await new Promise((resolve) => setTimeout(resolve, 25));
    searchTab.deliver(searchTab.id()!, "eggs", 2);
    await expect(second).resolves.toBe(2);
  });

  it("reuses a pinned search tab left over from an earlier session", async () => {
    const leftover = {
      id: 7,
      url: "https://www.starmarket.com/shop/search-results.html?q=bread&tab=products",
      active: false,
      lastAccessed: 1,
      pinned: true,
    };
    const tabs = new FakeTabs([leftover]);
    const searchTab = new SearchTab(tabs, 1000);
    const pending = searchTab.load(url("milk"), "milk");
    await tick();
    expect(tabs.opened).toEqual([]);
    expect(tabs.navigations).toEqual([{ tabId: 7, url: url("milk").toString() }]);
    searchTab.deliver(7, "milk", 1);
    await expect(pending).resolves.toBe(1);
  });
});
