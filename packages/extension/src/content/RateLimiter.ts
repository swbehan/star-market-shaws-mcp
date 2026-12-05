const realSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Keeps calls to the store at least `minIntervalMs` apart, so we never look like a burst. */
export class RateLimiter {
  private nextAllowed = 0;

  constructor(
    private readonly minIntervalMs = 500,
    private readonly now: () => number = Date.now,
    private readonly sleep: (ms: number) => Promise<void> = realSleep,
  ) {}

  async wait(): Promise<void> {
    const waitMs = this.nextAllowed - this.now();
    if (waitMs > 0) await this.sleep(waitMs);
    this.nextAllowed = this.now() + this.minIntervalMs;
  }
}
