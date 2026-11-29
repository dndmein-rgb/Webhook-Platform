import { describe, expect, it } from "vitest";
import { DEFAULT_BACKOFF, isExhausted, nextDelaySeconds } from "../../src/index";

describe("nextDelaySeconds", () => {
  it("is bounded by the exponential ceiling", () => {
    expect(nextDelaySeconds(1, DEFAULT_BACKOFF, () => 0.999)).toBe(29);
    expect(nextDelaySeconds(2, DEFAULT_BACKOFF, () => 0.999)).toBe(59);
  });

  it("never exceeds the cap", () => {
    const d = nextDelaySeconds(30, DEFAULT_BACKOFF, () => 0.999999);
    expect(d).toBeLessThanOrEqual(DEFAULT_BACKOFF.capSeconds);
  });

  it("returns 0 when jitter draws the floor", () => {
    expect(nextDelaySeconds(3, DEFAULT_BACKOFF, () => 0)).toBe(0);
  });

  it("stays within [0, ceiling] over many draws", () => {
    for (let i = 1; i <= 10; i++) {
      const ceiling = Math.min(
        DEFAULT_BACKOFF.capSeconds,
        DEFAULT_BACKOFF.baseSeconds * 2 ** (i - 1),
      );
      for (let j = 0; j < 200; j++) {
        const d = nextDelaySeconds(i, DEFAULT_BACKOFF);
        expect(d).toBeGreaterThanOrEqual(0);
        expect(d).toBeLessThanOrEqual(ceiling);
      }
    }
  });

  it("rejects attempt < 1", () => {
    expect(() => nextDelaySeconds(0, DEFAULT_BACKOFF)).toThrow();
  });
});

describe("isExhausted", () => {
  it("is true at and beyond the budget", () => {
    expect(isExhausted(7, DEFAULT_BACKOFF)).toBe(false);
    expect(isExhausted(8, DEFAULT_BACKOFF)).toBe(true);
  });
});

import { describe as describeBackoff, expect as expectBackoff, it as itBackoff } from "vitest";

describeBackoff("backoff default random", () => {
  itBackoff("uses Math.random when no random source is given", () => {
    const d = nextDelaySeconds(2, DEFAULT_BACKOFF);
    expectBackoff(d).toBeGreaterThanOrEqual(0);
    expectBackoff(d).toBeLessThanOrEqual(60);
  });
});
