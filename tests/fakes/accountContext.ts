import { type AccountContext, ShawsBanner, StarMarketBanner } from "@smsmcp/shared";

export const FAKE_SECRETS = {
  customerId: "555-000-1111",
  zipCode: "99999",
  shopToken: "eyJfake.token.value",
};

/** The page's public coupon client. Not personal, but it stays in the extension all the same. */
export const FAKE_COUPON_CLIENT = { id: "fake-ibm-client-id", secret: "fake-ibm-client-secret" };

export function starMarketContext(): AccountContext {
  return {
    banner: new StarMarketBanner(),
    storeId: "9001",
    serviceType: "DELIVERY",
    ...FAKE_SECRETS,
    couponClient: { ...FAKE_COUPON_CLIENT },
  };
}

export function shawsContext(): AccountContext {
  return { ...starMarketContext(), banner: new ShawsBanner() };
}
