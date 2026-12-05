import { StoreMcpError } from "./StoreMcpError";

export class BlockedRequestError extends StoreMcpError {
  readonly code = "blocked-request";

  constructor(readonly path: string) {
    super(path);
  }

  userMessage(): string {
    return `Blocked: this tool never calls ${this.path}.`;
  }
}
