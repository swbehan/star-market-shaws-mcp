import { describe, expect, it } from "vitest";
import {
  ApiChangedError,
  CouponSchema,
  CouponsOperation,
  NotLoggedInError,
  ProductCouponsOperation,
  ProductSchema,
  RequestGuard,
} from "@smsmcp/shared";
import { FAKE_COUPON_CLIENT, FAKE_SECRETS, starMarketContext } from "../fakes/accountContext";
import { FakeRuntime } from "../fakes/FakeRuntime";
import { fixture } from "../fakes/fixtures";

const guard = new RequestGuard();
const coupons = new CouponsOperation(guard);
const productCoupons = new ProductCouponsOperation(guard);
const ok = (body: unknown) => ({ status: 200, body });
const ctx = starMarketContext();

/** The coupon linked to the Tyson strips (960081622) in products-by-bpn-offers.json. */
const LINKED = "95462954";
const OFFERS = ok(fixture("products-by-bpn-offers").response);

const leaks = (value: unknown) => {
  const wire = JSON.stringify(value);
  for (const secret of [...Object.values(FAKE_SECRETS), ...Object.values(FAKE_COUPON_CLIENT)])
    expect(wire).not.toContain(secret);
  expect(wire).not.toContain("1000000000001");
};

describe("CouponsOperation", () => {
  it("asks the store's coupon list with the login token and j4u headers", async () => {
    const runtime = new FakeRuntime(ok(fixture("coupons-gallery").response));
    const list = await coupons.run(ctx, {}, runtime);
    expect(list).toHaveLength(10);
    for (const coupon of list) expect(CouponSchema.parse(coupon)).toEqual(coupon);
    const [request] = runtime.fetched;
    expect(request!.method).toBe("GET");
    expect(request!.url.host).toBe("www.starmarket.com");
    expect(request!.url.pathname).toBe("/abs/pub/xapi/offers/companiongalleryoffer");
    expect(request!.url.searchParams.get("storeId")).toBe("9001");
    expect(request!.url.searchParams.get("rand")).toMatch(/^\d+$/);
    expect([...request!.url.searchParams.keys()].sort()).toEqual(["rand", "storeId"]);
    expect(request!.headers).toEqual({
      Authorization: `Bearer ${FAKE_SECRETS.shopToken}`,
      "X-SWY_API_KEY": "emjou",
      "X-SWY_VERSION": "1.0",
      "X-SWY_BANNER": "starmarket",
      "X-SWY-APPLICATION-TYPE": "web",
    });
    leaks(list);
  });

  it("filters by name, description or value, ignoring case", async () => {
    const runtime = new FakeRuntime(ok(fixture("coupons-gallery").response));
    const list = await coupons.run(ctx, { query: "TWISTED tea" }, runtime);
    expect(list.map((coupon) => coupon.id)).toEqual(["42332749"]);
    const byValue = await coupons.run(ctx, { query: "per lb" }, runtime);
    expect(byValue.map((coupon) => coupon.id)).toEqual(["55670928"]);
  });

  it("matches the description, brand and category too", async () => {
    const body = structuredClone(fixture("coupons-gallery").response) as {
      companionGalleryOffer: Record<string, Record<string, unknown>>;
    };
    body.companionGalleryOffer["40475086"]!.brand = "Talking Rain";
    const runtime = new FakeRuntime(ok(body));
    const ids = async (query: string) =>
      (await coupons.run(ctx, { query }, runtime)).map((coupon) => coupon.id);
    expect(await ids("protein bars")).toEqual(["40545545"]);
    expect(await ids("talking rain")).toEqual(["40475086"]);
    expect(await ids("pet care")).toEqual(["40226653"]);
  });

  it("reads a gallery offer without brand or category", async () => {
    const body = structuredClone(fixture("coupons-gallery").response) as {
      companionGalleryOffer: Record<string, Record<string, unknown>>;
    };
    delete body.companionGalleryOffer["40226653"]!.brand;
    delete body.companionGalleryOffer["40226653"]!.category;
    const list = await coupons.run(ctx, { query: "beggin" }, new FakeRuntime(ok(body)));
    expect(list.map((coupon) => coupon.id)).toEqual(["40226653"]);
  });

  it("calls a refused list a logout and a strange one a changed site", async () => {
    await expect(coupons.run(ctx, {}, new FakeRuntime({ status: 401, body: {} }))).rejects.toThrow(
      NotLoggedInError,
    );
    await expect(coupons.run(ctx, {}, new FakeRuntime(ok({})))).rejects.toThrow(ApiChangedError);
  });
});

describe("ProductCouponsOperation", () => {
  it("returns the products and the coupons linked to them, in one batch call", async () => {
    const runtime = new FakeRuntime(OFFERS);
    const reply = await productCoupons.run(
      ctx,
      { productIds: ["960081622", "960517427"] },
      runtime,
    );
    expect(reply.products.map((product) => product.id)).toEqual(["960081622", "960517427"]);
    for (const product of reply.products) ProductSchema.parse(product);
    expect(reply.coupons).toEqual([
      expect.objectContaining({ id: LINKED, program: "for-u", productIds: ["960081622"] }),
    ]);
    const [request] = runtime.fetched;
    expect(request!.url.pathname).toBe("/abs/pub/xapi/catalog/products-by-bpn");
    expect(Object.fromEntries(request!.url.searchParams)).toMatchObject({
      bpn: "960081622,960517427",
      banner: "starmarket",
      "store-id": "9001",
      includeOffer: "true",
    });
    expect(request!.headers).toEqual({
      "ocp-apim-subscription-key": "6c21edb7bcda4f0e918348db16147431",
    });
    leaks(reply);
  });

  it("takes 1 to 30 product ids, all digits", () => {
    const schema = productCoupons.paramsSchema;
    expect(schema.safeParse({ productIds: [] }).success).toBe(false);
    expect(schema.safeParse({ productIds: ["abc"] }).success).toBe(false);
    const many = Array.from({ length: 31 }, (_, i) => String(i + 1));
    expect(schema.safeParse({ productIds: many }).success).toBe(false);
  });
});
