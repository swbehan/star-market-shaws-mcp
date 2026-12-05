import { describe, expect, it } from "vitest";
import { SearchResponseObserver } from "../../packages/extension/src/page/SearchResponseObserver";

function fakePage(replyBody: unknown) {
  const posted: unknown[] = [];
  const page = {
    location: { origin: "https://www.starmarket.com" },
    fetch: async (input: RequestInfo | URL) =>
      new Response(JSON.stringify({ url: String(input), ...(replyBody as object) }), {
        status: 200,
      }),
    postMessage: (message: unknown) => posted.push(message),
  };
  return { page, posted };
}

describe("SearchResponseObserver", () => {
  it("passes the page's own search reply to the extension and leaves the page's result untouched", async () => {
    const { page, posted } = fakePage({ primaryProducts: {} });
    new SearchResponseObserver(page).install();
    const reply = await page.fetch(
      "https://www.starmarket.com/abs/pub/xapi/pgmsearch/v1/search/products?q=bananas&rows=30",
    );
    expect(await reply.json()).toMatchObject({ primaryProducts: {} });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(posted).toEqual([
      expect.objectContaining({
        source: "smsmcp-search",
        query: "bananas",
        body: expect.objectContaining({ primaryProducts: {} }),
      }),
    ]);
  });

  it("ignores every other request", async () => {
    const { page, posted } = fakePage({});
    new SearchResponseObserver(page).install();
    await page.fetch("https://www.starmarket.com/abs/pub/xapi/search/autosuggest?q=ban");
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(posted).toEqual([]);
  });

  it("also reads replies the page fetches with XMLHttpRequest", () => {
    class FakeXhr {
      responseType = "";
      responseText = JSON.stringify({ primaryProducts: { response: { numFound: 0 } } });
      private listeners: (() => void)[] = [];
      open(_method: string, _url: string) {}
      addEventListener(_type: string, listener: () => void) {
        this.listeners.push(listener);
      }
      finish() {
        this.listeners.forEach((listener) => listener());
      }
    }
    const { page, posted } = fakePage({});
    new SearchResponseObserver({
      ...page,
      XMLHttpRequest: FakeXhr as unknown as typeof XMLHttpRequest,
    }).install();
    const xhr = new FakeXhr();
    xhr.open("GET", "/abs/pub/xapi/pgmsearch/v1/search/products?q=milk");
    xhr.finish();
    expect(posted).toEqual([
      expect.objectContaining({
        query: "milk",
        body: { primaryProducts: { response: { numFound: 0 } } },
      }),
    ]);
  });
});
