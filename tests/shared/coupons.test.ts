import { describe, expect, it } from "vitest";
import {
  ApiChangedError,
  CouponSchema,
  couponProgram,
  couponsFromGallery,
  couponsFromOffersData,
  dateOf,
  sitePgm,
} from "@smsmcp/shared";
import { fixture } from "../fakes/fixtures";

type OffersData = Parameters<typeof couponsFromOffersData>[0];
const offersData = () => fixture("search-offers-data").response as OffersData;

describe("couponProgram", () => {
  it("maps site programs both ways and rejects others", () => {
    expect(couponProgram("MF")).toBe("manufacturer");
    expect(couponProgram("SC")).toBe("store");
    expect(couponProgram("PD")).toBe("for-u");
    expect(couponProgram("SPD")).toBeNull();
    expect(couponProgram(undefined)).toBeNull();
    expect(sitePgm("for-u")).toBe("PD");
    expect(sitePgm("manufacturer")).toBe("MF");
    expect(sitePgm("store")).toBe("SC");
  });
});

describe("dateOf", () => {
  it("gives a date for epoch milliseconds and null for anything else", () => {
    expect(dateOf("1799942400000")).toBe("2027-01-14");
    expect(dateOf("")).toBeNull();
    expect(dateOf(" ")).toBeNull();
    expect(dateOf("soon")).toBeNull();
    expect(dateOf(null)).toBeNull();
  });
});

describe("couponsFromGallery", () => {
  const coupons = couponsFromGallery(fixture("coupons-gallery").response);

  it("reads every program, clipped or not", () => {
    expect(coupons).toHaveLength(10);
    expect(new Set(coupons.map((c) => c.program))).toEqual(
      new Set(["manufacturer", "store", "for-u"]),
    );
    expect(coupons.filter((c) => c.clipped)).toHaveLength(2);
    for (const coupon of coupons) expect(CouponSchema.parse(coupon)).toEqual(coupon);
  });

  it("gives the value text and an end date", () => {
    const first = coupons.find((c) => c.id === "40226653");
    expect(first).toMatchObject({ value: "$3.00 OFF", endsOn: "2027-01-14", productIds: [] });
    for (const coupon of coupons) expect(coupon.endsOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("carries no clip id", () => {
    expect(JSON.stringify(coupons)).not.toContain("clipId");
  });

  it("skips offers of an unknown program", () => {
    const raw = {
      companionGalleryOffer: {
        1: { offerId: "1", name: "n", description: "d", offerPgm: "ZZ", offerPrice: "x" },
      },
    };
    expect(couponsFromGallery(raw)).toEqual([]);
  });

  it("refuses a reply without the gallery", () => {
    expect(() => couponsFromGallery({})).toThrow(ApiChangedError);
  });
});

describe("couponsFromOffersData", () => {
  it("finds the banana coupon and links its product", () => {
    const coupons = couponsFromOffersData(offersData(), new Map([["0048406000701", "P-BANANA"]]));
    expect(coupons).toHaveLength(1);
    expect(coupons[0]).toMatchObject({
      id: "82541567",
      program: "for-u",
      value: "$0.49 per lb.",
      clipped: true,
      minQuantity: 1,
      productIds: ["P-BANANA"],
    });
    expect(JSON.stringify(coupons)).not.toContain("1000000000001");
  });

  it("merges an offer seen on two UPCs into one coupon", () => {
    const data = offersData();
    const [first] = Object.values(data!.upcs);
    const twice = { upcs: { A: first!, B: first! } };
    const coupons = couponsFromOffersData(
      twice,
      new Map([
        ["A", "p1"],
        ["B", "p2"],
      ]),
    );
    expect(coupons).toHaveLength(1);
    expect(coupons[0]?.productIds).toEqual(["p1", "p2"]);
  });

  it("lists a product once when its UPC repeats", () => {
    const [first] = Object.values(offersData()!.upcs);
    const twice = { upcs: { A: first!, B: first! } };
    const coupons = couponsFromOffersData(
      twice,
      new Map([
        ["A", "p1"],
        ["B", "p1"],
      ]),
    );
    expect(coupons[0]?.productIds).toEqual(["p1"]);
  });

  it("trims the value text", () => {
    const offer = {
      offerId: "9",
      offerPgm: "PD",
      isClippable: true,
      deleted: false,
      ecomDescription: " $8.09  Each ",
    };
    const data = { upcs: { A: { offers: { 9: offer } } } };
    expect(couponsFromOffersData(data, new Map([["A", "p"]]))[0]?.value).toBe("$8.09  Each");
  });

  it("leaves out promotions, unclippable and deleted offers", () => {
    const base = { offerPgm: "PD", isClippable: true, deleted: false };
    const offers = {
      1: { offerId: "1", ...base },
      2: { offerId: "2", ...base, isClippable: false },
      3: { offerId: "3", ...base, deleted: true },
      4: { offerId: "4", ...base, offerPgm: "SPD" },
    };
    const coupons = couponsFromOffersData({ upcs: { A: { offers } } }, new Map([["A", "p"]]));
    expect(coupons.map((c) => c.id)).toEqual(["1"]);
  });
});
