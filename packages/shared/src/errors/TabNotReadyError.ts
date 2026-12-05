import { StoreMcpError } from "./StoreMcpError";

/** A store tab was open before the extension was installed or updated, so it can't be reached yet. */
export class TabNotReadyError extends StoreMcpError {
  readonly code = "tab-not-ready";

  userMessage(bannerName: string): string {
    return `Reload your ${bannerName} tab in Chrome, then try again.`;
  }
}
