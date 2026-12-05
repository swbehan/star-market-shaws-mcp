import type { Banner } from "../banners/Banner";

/**
 * What the extension knows about the logged-in account. Lives only inside the extension:
 * it is never put in a bridge message, a log, or a tool reply.
 */
export type AccountContext = {
  banner: Banner;
  storeId: string;
  customerId: string;
  zipCode: string;
  shopToken: string;
};
