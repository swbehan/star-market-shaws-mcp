import type { Banner } from "../banners/Banner";

/**
 * What the extension knows about the logged-in account. Lives only inside the extension:
 * it is never put in a bridge message, a log, or a tool reply.
 */
export type AccountContext = {
  banner: Banner;
  storeId: string;
  /** The account's delivery or pickup choice, as the site reports it. */
  serviceType: string;
  customerId: string;
  zipCode: string;
  shopToken: string;
  /** The site's public coupon client from its page config; null when the page has none. */
  couponClient: { id: string; secret: string } | null;
};
