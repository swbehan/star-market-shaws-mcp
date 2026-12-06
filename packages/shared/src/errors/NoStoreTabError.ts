import { StoreMcpError } from "./StoreMcpError";

/** No store tab is open, and guessing which store the user shops at could send them to the wrong one. */
export class NoStoreTabError extends StoreMcpError {
  readonly code = "no-store-tab";

  /** The home URLs travel over the bridge as the detail, space-separated. */
  constructor(readonly homeUrls: string[]) {
    super(homeUrls.join(" "));
  }

  userMessage(bannerName: string): string {
    return `No ${bannerName} tab is open in Chrome. Open ${this.homeUrls.join(" or ")}, log in, then try again. This version supports ${bannerName} only.`;
  }
}
