import { StoreMcpError } from "./StoreMcpError";

/** No store tab is open, and guessing which store the user shops at could send them to the wrong one. */
export class NoStoreTabError extends StoreMcpError {
  readonly code = "no-store-tab";

  userMessage(): string {
    return "No store tab is open in Chrome. Open starmarket.com or shaws.com, log in, then try again.";
  }
}
