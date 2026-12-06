import { describe, expect, it } from "vitest";
import { starMarketContext } from "../fakes/accountContext";
import { CART, clip, gallery, LINKED, OFFERS, ok, UNLINKED } from "../fakes/clipReplies";
import { FakeRuntime } from "../fakes/FakeRuntime";
import { fixture } from "../fakes/fixtures";

const ctx = starMarketContext();

describe("ClipOperation and the cart", () => {
  it("skips the coupon list when no requested coupon covers a cart product", async () => {
    const runtime = new FakeRuntime([CART, OFFERS]);
    const results = await clip.run(ctx, { couponIds: [UNLINKED] }, runtime);
    expect(results).toEqual([{ couponId: UNLINKED, outcome: "not-in-cart" }]);
    expect(runtime.fetched).toHaveLength(2);
    expect(runtime.paced).toBe(0);
  });

  it("calls everything not in the cart on an empty cart, asking only for the cart", async () => {
    const runtime = new FakeRuntime([ok(fixture("cart-get-empty").response)]);
    const results = await clip.run(ctx, { couponIds: [LINKED, UNLINKED] }, runtime);
    expect(results).toEqual([
      { couponId: LINKED, outcome: "not-in-cart" },
      { couponId: UNLINKED, outcome: "not-in-cart" },
    ]);
    expect(runtime.fetched).toHaveLength(1);
  });

  it("looks up a cart of more than 30 products in batches of 30", async () => {
    const body = structuredClone(CART.body) as { carts: { cartItemsList: object[] }[] };
    const [first] = body.carts[0]!.cartItemsList;
    const more = Array.from({ length: 30 }, (_, i) => ({
      ...first,
      itemId: 970000000 + i,
      entryId: 100 + i,
    }));
    body.carts[0]!.cartItemsList.push(...more);
    const runtime = new FakeRuntime([
      ok(body),
      OFFERS,
      OFFERS,
      gallery("U"),
      ok(fixture("clip").response),
    ]);
    const results = await clip.run(ctx, { couponIds: [LINKED] }, runtime);
    expect(results).toEqual([{ couponId: LINKED, outcome: "clipped" }]);
    const batches = runtime.fetched
      .filter((request) => request.url.pathname.endsWith("/products-by-bpn"))
      .map((request) => request.url.searchParams.get("bpn")!.split(",").length);
    expect(batches).toEqual([30, 2]);
  });
});
