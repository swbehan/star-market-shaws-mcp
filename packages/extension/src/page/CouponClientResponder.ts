export type ResponderPage = {
  location: { origin: string };
  addEventListener: (type: "message", listener: (event: MessageEvent) => void) => void;
  postMessage: (message: unknown, targetOrigin: string) => void;
  SWY?: unknown;
};

export const COUPON_CLIENT_REQUEST = "smsmcp-coupon-client-request";
export const COUPON_CLIENT_REPLY = "smsmcp-coupon-client";

export type CouponClientRequest = { source: typeof COUPON_CLIENT_REQUEST; id: string };
export type CouponClientReply = {
  source: typeof COUPON_CLIENT_REPLY;
  id: string;
  client: { id: unknown; secret: unknown } | null;
};

type DatapowerConfig = { clientId?: unknown; clientSecret?: unknown };
type SwyGlobal = { CONFIGSERVICE?: { datapowerConfig?: DatapowerConfig } } | undefined;

/**
 * Runs in the store page itself. When the extension's content script asks, it reads the
 * site's public coupon client from the page's own config and answers. It changes nothing.
 */
export class CouponClientResponder {
  constructor(private readonly page: ResponderPage) {}

  install(): void {
    this.page.addEventListener("message", (event) => this.answer(event));
  }

  private answer(event: MessageEvent): void {
    if (event.source !== (this.page as unknown) || event.origin !== this.page.location.origin)
      return;
    const data = event.data as Partial<CouponClientRequest> | null;
    if (data?.source !== COUPON_CLIENT_REQUEST || typeof data.id !== "string") return;
    const reply: CouponClientReply = {
      source: COUPON_CLIENT_REPLY,
      id: data.id,
      client: this.client(),
    };
    this.page.postMessage(reply, this.page.location.origin);
  }

  private client(): CouponClientReply["client"] {
    const config = (this.page.SWY as SwyGlobal)?.CONFIGSERVICE?.datapowerConfig;
    if (!config) return null;
    return { id: config.clientId, secret: config.clientSecret };
  }
}
