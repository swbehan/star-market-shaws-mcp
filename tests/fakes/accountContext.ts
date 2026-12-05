import { type AccountContext, ShawsBanner, StarMarketBanner } from "@smsmcp/shared";

export const FAKE_SECRETS = {
  customerId: "555-000-1111",
  zipCode: "99999",
  shopToken: "eyJfake.token.value",
};

export function starMarketContext(): AccountContext {
  return {
    banner: new StarMarketBanner(),
    storeId: "9001",
    serviceType: "DELIVERY",
    ...FAKE_SECRETS,
  };
}

export function shawsContext(): AccountContext {
  return { banner: new ShawsBanner(), storeId: "9001", serviceType: "DELIVERY", ...FAKE_SECRETS };
}
