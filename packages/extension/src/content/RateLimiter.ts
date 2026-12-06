const realSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Keeps calls to the store at least `minIntervalMs` apart, so we never look like a burst. */
export class RateLimiter {
  private nextAllowed = 0;

  constructor(
    private readonly minIntervalMs = 500,
    private readonly now: () => number = Date.now,
    private readonly sleep: (ms: number) => Promise<void> = realSleep,
  ) {}

  /** Reserves the next free slot before sleeping, so concurrent callers never share one. */
  async wait(): Promise<void> {
    const now = this.now();
    const slot = Math.max(now, this.nextAllowed);
    this.nextAllowed = slot + this.minIntervalMs;
    if (slot > now) await this.sleep(slot - now);
  }
}
