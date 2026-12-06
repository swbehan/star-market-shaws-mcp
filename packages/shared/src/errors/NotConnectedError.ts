import { StoreMcpError } from "./StoreMcpError";

const HELP =
  "https://github.com/swbehan/star-market-shaws-mcp/blob/main/docs/SETUP.md#troubleshooting";

export class NotConnectedError extends StoreMcpError {
  readonly code = "not-connected";

  userMessage(bannerName: string): string {
    return `The ${bannerName} extension isn't connected. Open Chrome with the extension installed. Help: ${HELP}`;
  }
}
