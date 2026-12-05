import { possessive } from "./possessive";
import { StoreMcpError } from "./StoreMcpError";

/** The site answered in a way this version doesn't understand. Never guess past it. */
export class ApiChangedError extends StoreMcpError {
  readonly code = "api-changed";

  constructor(readonly operation: string) {
    super(operation);
  }

  userMessage(bannerName: string): string {
    return `${possessive(bannerName)} website changed (${this.operation}). Update the package or report it at https://github.com/swbehan/star-market-shaws-mcp/issues.`;
  }
}
