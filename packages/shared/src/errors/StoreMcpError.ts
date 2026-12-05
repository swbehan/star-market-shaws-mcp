export type WireError = { code: string; detail?: string };

/** Base for every error a user can see. Each subclass knows its own message and wire code. */
export abstract class StoreMcpError extends Error {
  abstract readonly code: string;

  constructor(readonly detail?: string) {
    super(detail ?? new.target.name);
    this.name = new.target.name;
  }

  /** The message Claude passes on to the user, worded for the given store. */
  abstract userMessage(bannerName: string): string;

  toWire(): WireError {
    return this.detail === undefined
      ? { code: this.code }
      : { code: this.code, detail: this.detail };
  }
}
