import { describe, expect, it } from "vitest";
import { SearchReplyRelay } from "../../packages/extension/src/content/SearchReplyRelay";

function fakeWindow() {
  let listener: ((event: MessageEvent) => void) | null = null;
  const win = {
    location: { origin: "https://www.starmarket.com" },
    addEventListener: (_type: string, fn: (event: MessageEvent) => void) => {
      listener = fn;
    },
  };
  const dispatch = (event: Partial<MessageEvent>) => listener?.(event as MessageEvent);
  return { win, dispatch };
}

describe("SearchReplyRelay", () => {
  it("forwards the page's search replies to the background", () => {
    const { win, dispatch } = fakeWindow();
    const sent: unknown[] = [];
    new SearchReplyRelay(win, (message) => sent.push(message)).install();
    dispatch({
      source: win as unknown as Window,
      origin: win.location.origin,
      data: { source: "smsmcp-search", query: "milk", body: { a: 1 } },
    });
    expect(sent).toEqual([{ kind: "search-reply", query: "milk", body: { a: 1 } }]);
  });

  it("ignores messages from other origins, other windows, or other senders", () => {
    const { win, dispatch } = fakeWindow();
    const sent: unknown[] = [];
    new SearchReplyRelay(win, (message) => sent.push(message)).install();
    const data = { source: "smsmcp-search", query: "milk", body: {} };
    dispatch({ source: win as unknown as Window, origin: "https://evil.example", data });
    dispatch({ source: {} as Window, origin: win.location.origin, data });
    dispatch({
      source: win as unknown as Window,
      origin: win.location.origin,
      data: { source: "other" },
    });
    expect(sent).toEqual([]);
  });
});
