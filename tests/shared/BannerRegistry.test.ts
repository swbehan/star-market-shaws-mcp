import { describe, expect, it } from "vitest";
import {
  InvalidInputError,
  StarMarketBanner,
  allBanners,
  storeNames,
  supportedBanners,
} from "@smsmcp/shared";

const registry = allBanners();

describe("BannerRegistry", () => {
  it("finds a banner by host", () => {
    expect(registry.forHost("www.shaws.com")?.displayName).toBe("Shaw's");
    expect(registry.forHost("www.starmarket.com")?.id).toBe("starmarket");
  });

  it("returns null for other hosts", () => {
    expect(registry.forHost("www.safeway.com")).toBeNull();
  });

  it("finds a banner by id and rejects unknown ids", () => {
    expect(registry.get("shaws").host).toBe("www.shaws.com");
    expect(() => registry.get("safeway")).toThrow(InvalidInputError);
  });
});

describe("supportedBanners", () => {
  it("enables only Star Market in this version", () => {
    expect(
      supportedBanners()
        .all()
        .map((b) => b.id),
    ).toEqual(["starmarket"]);
    expect(supportedBanners().forHost("www.shaws.com")).toBeNull();
    expect(allBanners().get("shaws").enabled).toBe(false);
  });

  it("names the stores it supports", () => {
    expect(storeNames(supportedBanners())).toBe("Star Market");
    expect(storeNames(allBanners())).toBe("Star Market/Shaw's");
  });
});

describe("Banner.ownsUrl", () => {
  const starMarket = new StarMarketBanner();

  it("owns https URLs on its own host only", () => {
    expect(starMarket.ownsUrl(new URL("https://www.starmarket.com/abs/pub/x"))).toBe(true);
    expect(starMarket.ownsUrl(new URL("https://www.shaws.com/abs/pub/x"))).toBe(false);
    expect(starMarket.ownsUrl(new URL("http://www.starmarket.com/"))).toBe(false);
    expect(starMarket.ownsUrl(new URL("https://www.starmarket.com.evil.example/"))).toBe(false);
  });
});
