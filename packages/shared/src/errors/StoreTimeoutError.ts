import { StoreMcpError } from "./StoreMcpError";

/** The extension is connected, but the store page didn't answer before the call gave up. */
export class StoreTimeoutError extends StoreMcpError {
  readonly code = "store-timeout";

  userMessage(bannerName: string): string {
    return `${bannerName} didn't answer in time. Try again.`;
  }
}
