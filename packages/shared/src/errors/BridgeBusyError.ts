import { StoreMcpError } from "./StoreMcpError";

export class BridgeBusyError extends StoreMcpError {
  readonly code = "bridge-busy";

  userMessage(bannerName: string): string {
    return `Another Claude Code session is using the ${bannerName} extension right now. Close it or use that session.`;
  }
}
