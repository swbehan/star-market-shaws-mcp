import { describe, expect, it } from "vitest";
import { BannerRegistry, StarMarketBanner } from "@smsmcp/shared";
import { RequestDispatcher } from "../../packages/extension/src/background/RequestDispatcher";
import { StoreTabLocator } from "../../packages/extension/src/background/StoreTabLocator";
import { FakeTabs } from "../fakes/FakeTabs";

const banners = new BannerRegistry([new StarMarketBanner()]);
const request = { id: "1", operation: "connection" as const, params: {} };

function setup() {
  const tabs = new FakeTabs([
    { id: 1, url: "https://www.starmarket.com/", active: true, lastAccessed: 1 },
  ]);
  return {
    tabs,
    dispatcher: new RequestDispatcher(new StoreTabLocator(tabs, banners, () => null), tabs),
  };
}

describe("RequestDispatcher", () => {
  it("forwards the request to the store tab and returns its reply", async () => {
    const { tabs, dispatcher } = setup();
    tabs.onSend = async () => ({ id: "1", ok: true, data: { fine: true } });
    expect(await dispatcher.handle(request)).toEqual({ id: "1", ok: true, data: { fine: true } });
    expect(tabs.sent).toEqual([{ tabId: 1, message: { kind: "bridge", request } }]);
  });

  it("asks for a tab reload when the tab can't be reached", async () => {
    const { tabs, dispatcher } = setup();
    tabs.onSend = async () => {
      throw new Error("Could not establish connection. Receiving end does not exist.");
    };
    expect(await dispatcher.handle(request)).toMatchObject({
      ok: false,
      error: { code: "tab-not-ready" },
    });
  });

  it("treats a malformed tab reply as a changed site", async () => {
    const { tabs, dispatcher } = setup();
    tabs.onSend = async () => ({ nonsense: true });
    expect(await dispatcher.handle(request)).toMatchObject({
      ok: false,
      error: { code: "api-changed" },
    });
  });
});
