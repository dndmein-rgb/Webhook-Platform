import { describe, expect, it, vi } from "vitest";
import { createTokenBucket } from "../../src/health/rate-limiter";

describe("createTokenBucket", () => {
  it("passes capacity, per-second refill and the clock to the script", async () => {
    const eval_ = vi.fn(() => Promise.resolve([1, 0]));
    const bucket = createTokenBucket({ eval: eval_ } as never);

    const r = await bucket.take("e1", 60, 1_000);

    expect(eval_).toHaveBeenCalledWith(
      expect.any(String),
      1,
      "rl:bucket:e1",
      "60",
      "1",
      "1000",
      "1",
    );
    expect(r).toEqual({ allowed: true, retryAfterMs: 0 });
  });

  it("reports denial with the wait time", async () => {
    const bucket = createTokenBucket({ eval: vi.fn(() => Promise.resolve([0, 750])) } as never);
    expect(await bucket.take("e1", 60, 0)).toEqual({ allowed: false, retryAfterMs: 750 });
  });
});
