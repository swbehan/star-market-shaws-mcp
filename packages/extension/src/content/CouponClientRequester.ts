import {
  COUPON_CLIENT_REPLY,
  COUPON_CLIENT_REQUEST,
  type CouponClientReply,
  type CouponClientRequest,
} from "../page/CouponClientResponder";
import type { CouponClient } from "./AccountContextLoader";

export type RequesterWindow = {
  location: { origin: string };
  addEventListener: (type: "message", listener: (event: MessageEvent) => void) => void;
  removeEventListener: (type: "message", listener: (event: MessageEvent) => void) => void;
  postMessage: (message: unknown, targetOrigin: string) => void;
};

/**
 * Asks the page script for the site's public coupon client. The content script can't read
 * the page's own variables, so it asks by message and gives null if no answer comes in time.
 */
export class CouponClientRequester {
  private nextId = 0;

  constructor(
    private readonly win: RequesterWindow,
    private readonly timeoutMs = 2000,
  ) {}

  request(): Promise<CouponClient | null> {
    const id = `${Date.now()}-${(this.nextId += 1)}-${Math.random().toString(36).slice(2)}`;
    return new Promise((resolve) => {
      const finish = (client: CouponClient | null) => {
        clearTimeout(timer);
        this.win.removeEventListener("message", listener);
        resolve(client);
      };
      const listener = (event: MessageEvent) => {
        const reply = this.replyTo(id, event);
        if (reply) finish(this.clientIn(reply));
      };
      const timer = setTimeout(() => finish(null), this.timeoutMs);
      this.win.addEventListener("message", listener);
      const message: CouponClientRequest = { source: COUPON_CLIENT_REQUEST, id };
      this.win.postMessage(message, this.win.location.origin);
    });
  }

  private replyTo(id: string, event: MessageEvent): CouponClientReply | null {
    if (event.source !== (this.win as unknown) || event.origin !== this.win.location.origin)
      return null;
    const data = event.data as Partial<CouponClientReply> | null;
    return data?.source === COUPON_CLIENT_REPLY && data.id === id
      ? (data as CouponClientReply)
      : null;
  }

  private clientIn(reply: CouponClientReply): CouponClient | null {
    const { id, secret } = reply.client ?? {};
    return typeof id === "string" && typeof secret === "string" ? { id, secret } : null;
  }
}
