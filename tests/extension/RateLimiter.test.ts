import { describe, expect, it } from "vitest";
import { RateLimiter } from "../../packages/extension/src/content/RateLimiter";

describe("RateLimiter", () => {
  it("spaces calls at least the minimum interval apart", async () => {
    let now = 1_000;
    const slept: number[] = [];
    const limiter = new RateLimiter(
      500,
      () => now,
      async (ms) => {
        slept.push(ms);
        now += ms;
      },
    );
    await limiter.wait();
    now += 100;
    await limiter.wait();
    expect(slept).toEqual([400]);
  });

  it("doesn't wait when calls are already far apart", async () => {
    let now = 0;
    const limiter = new RateLimiter(
      500,
      () => now,
      async () => {
        throw new Error("should not sleep");
      },
    );
    await limiter.wait();
    now += 600;
    await limiter.wait();
  });
});
