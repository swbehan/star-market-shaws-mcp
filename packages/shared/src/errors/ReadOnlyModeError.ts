import { StoreMcpError } from "./StoreMcpError";

/** The user started the server with STORE_MCP_READ_ONLY=1, so nothing may change the cart. */
export class ReadOnlyModeError extends StoreMcpError {
  readonly code = "read-only";

  userMessage(): string {
    return "Read-only mode is on (STORE_MCP_READ_ONLY=1), so the cart can't be changed. Ask the user to turn it off if they want Claude to fill the cart.";
  }
}
