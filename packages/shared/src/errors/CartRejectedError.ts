import { StoreMcpError } from "./StoreMcpError";

/** The store answered a cart change with its own error list. */
export class CartRejectedError extends StoreMcpError {
  readonly code = "cart-rejected";

  constructor(readonly reason: string) {
    super(reason);
  }

  userMessage(): string {
    return `The store didn't accept that: ${this.reason}`;
  }
}
