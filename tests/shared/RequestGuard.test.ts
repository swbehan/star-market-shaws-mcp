import { describe, expect, it } from "vitest";
import { BlockedRequestError, RequestGuard, type SiteRequest } from "@smsmcp/shared";
import { starMarketContext } from "../fakes/accountContext";

const guard = new RequestGuard();
const request = (url: string, method: SiteRequest["method"] = "GET"): SiteRequest => ({
  method,
  url: new URL(url),
  headers: {},
});

describe("RequestGuard", () => {
  it("allows the store's product details call", () => {
    expect(() =>
      guard.check(
        starMarketContext(),
        request("https://www.starmarket.com/abs/pub/xapi/product/v2/pdpdata?bpn=1"),
      ),
    ).not.toThrow();
  });

  it("blocks other hosts, including the other banner", () => {
    expect(() =>
      guard.check(
        starMarketContext(),
        request("https://www.shaws.com/abs/pub/xapi/product/v2/pdpdata"),
      ),
    ).toThrow(BlockedRequestError);
    expect(() =>
      guard.check(starMarketContext(), request("https://evil.example/abs/pub/xapi/x")),
    ).toThrow(BlockedRequestError);
  });

  it.each([
    [
      "GET",
      "https://www.starmarket.com/abs/pub/osdp/reservationservice/api/v1/reservation/slots/x",
    ],
    ["POST", "https://www.starmarket.com/checkout"],
    ["POST", "https://www.starmarket.com/abs/pub/erums/cartservice/api/v2/checkout/submit"],
    ["GET", "https://www.starmarket.com/abs/pub/osar/snsorderorch/api/sns/x"],
    ["POST", "https://www.starmarket.com/abs/pub/cnc/ucaservice/api/uca/customers/x/stores"],
    ["POST", "https://www.starmarket.com/abs/pub/payment/api/cards"],
    ["GET", "https://www.starmarket.com/abs/pub/erums/subscriptionservice/api/v1/x"],
    ["POST", "https://www.starmarket.com/abs/pub/xapi/orders/x"],
  ] as const)("blocks %s %s", (method, url) => {
    expect(() => guard.check(starMarketContext(), request(url, method))).toThrow(
      BlockedRequestError,
    );
  });
});
