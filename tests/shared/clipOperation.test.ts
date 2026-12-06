import { describe, expect, it } from "vitest";
import {
  ApiChangedError,
  ClipOperation,
  ClipResultSchema,
  CouponsOperation,
  NotLoggedInError,
  ProductCouponsOperation,
  RequestGuard,
} from "@smsmcp/shared";
import { FAKE_COUPON_CLIENT, FAKE_SECRETS, starMarketContext } from "../fakes/accountContext";
import { FakeRuntime } from "../fakes/FakeRuntime";
import { fixture } from "../fakes/fixtures";

const guard = new RequestGuard();
const clip = new ClipOperation(
  guard,
  new CouponsOperation(guard),
  new ProductCouponsOperation(guard),
);
const ok = (body: unknown) => ({ status: 200, body });
const ctx = starMarketContext();

/** The coupon linked to the Tyson strips (960081622) in products-by-bpn-offers.json. */
const LINKED = "95462954";
/** A coupon in the gallery that covers nothing in the cart. */
const UNLINKED = "40226653";
const CART = ok(fixture("cart-coupon-unclipped").response);
const OFFERS = ok(fixture("products-by-bpn-offers").response);
const CLIP_PATH = "/abs/pub/web/j4u/api/offers/clip";

type GalleryBody = { companionGalleryOffer: Record<string, Record<string, unknown>> };

function gallery(linkedStatus: "U" | "C") {
  const body = structuredClone(fixture("coupons-gallery").response) as GalleryBody;
  body.companionGalleryOffer[LINKED] = {
    offerId: LINKED,
    name: "Tyson",
    description: "Any Tyson Frozen Chicken Strips",
    offerPgm: "PD",
    offerPrice: "$8.09 Each",
    status: linkedStatus,
    endDate: "1799942400000",
  };
  return ok(body);
}

const clipReply = (fields: Record<string, unknown>) =>
  ok({
    items: [
      { clipType: "C", itemId: LINKED, itemType: "PD", ...fields },
      { clipType: "L", itemId: LINKED, itemType: "PD", ...fields },
    ],
  });

const clips = (runtime: FakeRuntime) =>
  runtime.fetched.filter((request) => request.url.pathname === CLIP_PATH);

function noLeaks(value: unknown) {
  const wire = JSON.stringify(value);
  for (const secret of [...Object.values(FAKE_SECRETS), ...Object.values(FAKE_COUPON_CLIENT)])
    expect(wire).not.toContain(secret);
  expect(wire).not.toContain("1000000000001");
}

describe("ClipOperation", () => {
  it("clips only coupons linked to the cart, one paced request each", async () => {
    const runtime = new FakeRuntime([CART, OFFERS, gallery("U"), ok(fixture("clip").response)]);
    const results = await clip.run(ctx, { couponIds: [LINKED, UNLINKED] }, runtime);
    expect(results).toEqual([
      { couponId: LINKED, outcome: "clipped" },
      { couponId: UNLINKED, outcome: "not-in-cart" },
    ]);
    for (const result of results) ClipResultSchema.parse(result);
    const sent = clips(runtime);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.method).toBe("POST");
    expect(sent[0]!.url.searchParams.get("storeId")).toBe("9001");
    expect(sent[0]!.body).toEqual({
      items: [
        { clipType: "C", itemId: LINKED, itemType: "PD" },
        { clipType: "L", itemId: LINKED, itemType: "PD" },
      ],
    });
    expect(sent[0]!.headers).toEqual({
      "X-IBM-Client-Id": FAKE_COUPON_CLIENT.id,
      "X-IBM-Client-Secret": FAKE_COUPON_CLIENT.secret,
      "X-swyConsumerDirectoryPro": FAKE_SECRETS.shopToken,
      "X-SWY_API_KEY": "emjou",
      "X-SWY_VERSION": "1.1",
      "X-SWY_BANNER": "starmarket",
    });
    expect(runtime.paced).toBe(1);
    expect(runtime.fetched[1]!.url.searchParams.get("bpn")).toBe("960081622,960517427");
    noLeaks(results);
  });

  it("calls a coupon clipped in the list already clipped, and sends nothing", async () => {
    const runtime = new FakeRuntime([CART, OFFERS, gallery("C")]);
    const results = await clip.run(ctx, { couponIds: [LINKED] }, runtime);
    expect(results).toEqual([{ couponId: LINKED, outcome: "already-clipped" }]);
    expect(clips(runtime)).toHaveLength(0);
    expect(runtime.paced).toBe(0);
  });

  it("calls the store's duplicate answer already clipped", async () => {
    const duplicate = clipReply({
      status: 0,
      errorCd: "EMJOC4007E",
      errorMsg: "Duplicate, item already clipped",
    });
    const runtime = new FakeRuntime([CART, OFFERS, gallery("U"), duplicate]);
    const results = await clip.run(ctx, { couponIds: [LINKED] }, runtime);
    expect(results).toEqual([{ couponId: LINKED, outcome: "already-clipped" }]);
  });

  it("passes on the store's refusal with its reason", async () => {
    const runtime = new FakeRuntime([
      CART,
      OFFERS,
      gallery("U"),
      ok(fixture("clip-refused").response),
    ]);
    const results = await clip.run(ctx, { couponIds: [LINKED] }, runtime);
    expect(results).toEqual([
      { couponId: LINKED, outcome: "refused", reason: "Invalid item type." },
    ]);
  });

  it("never passes on a refusal reason that could hold account data", async () => {
    const refused = clipReply({ status: 0, errorCd: "X", errorMsg: "Member 55512345678 blocked" });
    const runtime = new FakeRuntime([CART, OFFERS, gallery("U"), refused]);
    const [result] = await clip.run(ctx, { couponIds: [LINKED] }, runtime);
    expect(result).toEqual({ couponId: LINKED, outcome: "refused", reason: "no reason given" });
  });

  it("calls a clip reply in another shape a changed site, and a refused call a logout", async () => {
    const strange = new FakeRuntime([CART, OFFERS, gallery("U"), ok({ result: "ok" })]);
    await expect(clip.run(ctx, { couponIds: [LINKED] }, strange)).rejects.toThrow(
      new ApiChangedError("clip"),
    );
    const loggedOut = new FakeRuntime([CART, OFFERS, gallery("U"), { status: 401, body: {} }]);
    await expect(clip.run(ctx, { couponIds: [LINKED] }, loggedOut)).rejects.toThrow(
      NotLoggedInError,
    );
  });

  it("refuses to start without the page's coupon client, before any request", async () => {
    const runtime = new FakeRuntime([CART, OFFERS, gallery("U")]);
    const noClient = { ...ctx, couponClient: null };
    await expect(clip.run(noClient, { couponIds: [LINKED] }, runtime)).rejects.toThrow(
      new ApiChangedError("clip"),
    );
    expect(runtime.fetched).toHaveLength(0);
  });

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

  it("takes 1 to 10 unique coupon ids, all digits", () => {
    const schema = clip.paramsSchema;
    const eleven = Array.from({ length: 11 }, (_, i) => String(1000 + i));
    expect(schema.safeParse({ couponIds: eleven }).success).toBe(false);
    expect(schema.safeParse({ couponIds: [LINKED, LINKED] }).success).toBe(false);
    expect(schema.safeParse({ couponIds: ["abc"] }).success).toBe(false);
    expect(schema.safeParse({ couponIds: [] }).success).toBe(false);
    expect(schema.safeParse({ couponIds: [LINKED] }).success).toBe(true);
  });
});
