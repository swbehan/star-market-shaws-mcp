import { describe, expect, it } from "vitest";
import { CouponClientRequester } from "../../packages/extension/src/content/CouponClientRequester";
import { CouponClientResponder } from "../../packages/extension/src/page/CouponClientResponder";

type Listener = (event: MessageEvent) => void;

/** One window shared by the page script and the content script, delivering posts like a browser. */
function fakeWindow(swy?: unknown) {
  const listeners = new Set<Listener>();
  const posted: unknown[] = [];
  const win = {
    location: { origin: "https://www.starmarket.com" },
    SWY: swy,
    addEventListener: (_type: "message", fn: Listener) => listeners.add(fn),
    removeEventListener: (_type: "message", fn: Listener) => listeners.delete(fn),
    postMessage: (data: unknown, _targetOrigin: string) => {
      posted.push(data);
      queueMicrotask(() =>
        dispatch({ source: win as unknown as Window, origin: win.location.origin, data }),
      );
    },
  };
  const dispatch = (event: Partial<MessageEvent>) =>
    [...listeners].forEach((listener) => listener(event as MessageEvent));
  return { win, posted, dispatch, listeners };
}

const config = {
  CONFIGSERVICE: { datapowerConfig: { clientId: "fake-id", clientSecret: "fake-secret" } },
};

describe("CouponClientRequester and CouponClientResponder", () => {
  it("gets the page's coupon client through the page script", async () => {
    const { win, listeners } = fakeWindow(config);
    new CouponClientResponder(win).install();
    const client = await new CouponClientRequester(win, 1000).request();
    expect(client).toEqual({ id: "fake-id", secret: "fake-secret" });
    expect(listeners.size).toBe(1);
  });

  it("gives null when the page has no config, or the values are missing", async () => {
    for (const swy of [undefined, {}, { CONFIGSERVICE: { datapowerConfig: { clientId: "x" } } }]) {
      const { win } = fakeWindow(swy);
      new CouponClientResponder(win).install();
      expect(await new CouponClientRequester(win, 1000).request()).toBeNull();
    }
  });

  it("gives null when nothing answers in time", async () => {
    const { win, listeners } = fakeWindow(config);
    expect(await new CouponClientRequester(win, 10).request()).toBeNull();
    expect(listeners.size).toBe(0);
  });

  it("ignores answers from other origins, other windows, or to other requests", async () => {
    const { win, posted, dispatch } = fakeWindow(config);
    const pending = new CouponClientRequester(win, 50).request();
    const { id } = posted[0] as { id: string };
    const data = { source: "smsmcp-coupon-client", id, client: { id: "evil", secret: "evil" } };
    dispatch({ source: win as unknown as Window, origin: "https://evil.example", data });
    dispatch({ source: {} as Window, origin: win.location.origin, data });
    dispatch({
      source: win as unknown as Window,
      origin: win.location.origin,
      data: { ...data, id: "other" },
    });
    expect(await pending).toBeNull();
  });

  it("answers only same-origin requests from its own window", async () => {
    const { win, posted, dispatch } = fakeWindow(config);
    new CouponClientResponder(win).install();
    const data = { source: "smsmcp-coupon-client-request", id: "1" };
    dispatch({ source: win as unknown as Window, origin: "https://evil.example", data });
    dispatch({ source: {} as Window, origin: win.location.origin, data });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(posted).toEqual([]);
  });
});
