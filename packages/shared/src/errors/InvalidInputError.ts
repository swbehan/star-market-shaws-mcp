import { StoreMcpError } from "./StoreMcpError";

export class InvalidInputError extends StoreMcpError {
  readonly code = "invalid-input";

  constructor(readonly problem: string) {
    super(problem);
  }

  userMessage(): string {
    return `Invalid input: ${this.problem}`;
  }
}
