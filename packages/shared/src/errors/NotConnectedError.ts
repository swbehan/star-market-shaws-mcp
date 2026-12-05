import { StoreMcpError } from "./StoreMcpError";

export class NotConnectedError extends StoreMcpError {
  readonly code = "not-connected";

  userMessage(bannerName: string): string {
    return `The ${bannerName} extension isn't connected. Open Chrome with the extension installed (see README).`;
  }
}
