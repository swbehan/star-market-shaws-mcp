import { afterEach, describe, expect, it, vi } from "vitest";
import { ChromeTabsApi } from "../../packages/extension/src/background/ChromeTabsApi";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ChromeTabsApi", () => {
  it("hands back a new tab's id without waiting for the page to finish loading", async () => {
    vi.stubGlobal("chrome", {
      tabs: {
        create: async () => ({ id: 5, status: "loading" }),
        get: async () => ({ id: 5, status: "loading" }),
        onUpdated: { addListener: () => {}, removeListener: () => {} },
      },
    });
    const opened = new ChromeTabsApi().openInBackground("https://www.starmarket.com/");
    const timeout = new Promise((resolve) => setTimeout(() => resolve("still waiting"), 50));
    await expect(Promise.race([opened, timeout])).resolves.toBe(5);
  });

  it("reports which store tabs are pinned", async () => {
    vi.stubGlobal("chrome", {
      tabs: {
        query: async () => [
          {
            id: 1,
            url: "https://www.starmarket.com/",
            active: true,
            pinned: true,
            lastAccessed: 3,
          },
        ],
      },
    });
    expect(await new ChromeTabsApi().list()).toEqual([
      { id: 1, url: "https://www.starmarket.com/", active: true, lastAccessed: 3, pinned: true },
    ]);
  });
});
