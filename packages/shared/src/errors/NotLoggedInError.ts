import { StoreMcpError } from "./StoreMcpError";

export class NotLoggedInError extends StoreMcpError {
  readonly code = "not-logged-in";

  constructor(readonly homeUrl: string) {
    super(homeUrl);
  }

  userMessage(bannerName: string): string {
    return `You're not logged in to ${bannerName}. Log in at ${this.homeUrl} in Chrome, then try again.`;
  }
}
