import { StoreMcpError } from "./StoreMcpError";

/** The user started the server with STORE_MCP_READ_ONLY=1, so nothing may change the cart. */
export class ReadOnlyModeError extends StoreMcpError {
  readonly code = "read-only";

  userMessage(): string {
    return "Read-only mode is on (STORE_MCP_READ_ONLY=1), so Claude can't change the cart or clip coupons. Ask the user to turn it off if they want Claude to do that.";
  }
}
