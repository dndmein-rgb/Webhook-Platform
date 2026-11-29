import { describe, expect, it } from "vitest";
import { classify, parseRetryAfter } from "../../src/index";

describe("classify", () => {
  it.each([200, 201, 204, 299])("%i is succeeded", (status) => {
    expect(classify({ kind: "response", status, retryAfterSeconds: null })).toEqual({
      action: "succeeded",
    });
  });

  it.each([408, 425, 429, 500, 503])("%i is retryable", (status) => {
    expect(classify({ kind: "response", status, retryAfterSeconds: 7 })).toMatchObject({
      action: "retry",
      retryAfterSeconds: 7,
    });
  });

  it("410 is dead and flags the endpoint for disable", () => {
    expect(classify({ kind: "response", status: 410, retryAfterSeconds: null })).toEqual({
      action: "dead",
      reason: "gone",
      disableEndpoint: true,
    });
  });

  it.each([400, 401, 404, 422])("%i is dead without disabling", (status) => {
    expect(classify({ kind: "response", status, retryAfterSeconds: null })).toMatchObject({
      action: "dead",
      disableEndpoint: false,
    });
  });

  it.each([301, 302, 307])("%i is a non-followed redirect failure", (status) => {
    expect(classify({ kind: "response", status, retryAfterSeconds: null })).toEqual({
      action: "failure_redirect",
    });
  });

  it("timeout and network errors retry", () => {
    expect(classify({ kind: "timeout" }).action).toBe("retry");
    expect(classify({ kind: "network_error", code: "ECONNRESET" })).toMatchObject({
      action: "retry",
      reason: "network:ECONNRESET",
    });
  });

  it("blocked addresses and oversize bodies are dead", () => {
    expect(classify({ kind: "blocked_address" }).action).toBe("dead");
    expect(classify({ kind: "body_too_large" }).action).toBe("dead");
  });

  it("status outside 1xx-5xx is dead, not silently retried", () => {
    expect(classify({ kind: "response", status: 999, retryAfterSeconds: null })).toMatchObject({
      action: "dead",
    });
  });
});

describe("parseRetryAfter", () => {
  const now = new Date("2026-01-01T00:00:00Z");

  it("parses delta-seconds", () => {
    expect(parseRetryAfter("30", now)).toBe(30);
  });

  it("parses an HTTP-date relative to now", () => {
    expect(parseRetryAfter("Thu, 01 Jan 2026 00:01:00 GMT", now)).toBe(60);
  });

  it("clamps past dates to zero", () => {
    expect(parseRetryAfter("Wed, 31 Dec 2025 23:59:00 GMT", now)).toBe(0);
  });

  it("returns null for absent or garbage values", () => {
    expect(parseRetryAfter(undefined, now)).toBeNull();
    expect(parseRetryAfter("soon", now)).toBeNull();
  });
});

describe("classify coverage gaps", () => {
  it("returns null for an absent Retry-After", () => {
    expect(parseRetryAfter(undefined, new Date())).toBeNull();
  });

  it("returns null for an unparseable Retry-After", () => {
    expect(parseRetryAfter("   ", new Date())).toBeNull();
  });

  it("passes through a 429 Retry-After delay", () => {
    expect(classify({ kind: "response", status: 429, retryAfterSeconds: 9 })).toEqual({
      action: "retry",
      reason: "http_429",
      retryAfterSeconds: 9,
    });
  });
});

describe("classify branch gaps", () => {
  it("treats a non-numeric network code via name fallback", () => {
    expect(classify({ kind: "network_error", code: "ETIMEDOUT" })).toMatchObject({
      action: "retry",
      reason: "network:ETIMEDOUT",
    });
  });

  it("classifies a 4xx status other than the listed ones as dead", () => {
    expect(classify({ kind: "response", status: 418, retryAfterSeconds: null })).toMatchObject({
      action: "dead",
      reason: "http_418",
    });
  });

  it("classifies a 1xx status as unexpected and dead", () => {
    expect(classify({ kind: "response", status: 100, retryAfterSeconds: null })).toMatchObject({
      action: "dead",
      reason: "unexpected_status_100",
    });
  });
});

describe("classify remaining branches", () => {
  it("retry-after is ignored for a non-retryable status", () => {
    expect(classify({ kind: "response", status: 400, retryAfterSeconds: 30 })).toMatchObject({
      action: "dead",
      disableEndpoint: false,
    });
  });

  it("parses an HTTP-date Retry-After that is in the past as zero", () => {
    expect(parseRetryAfter("Wed, 21 Oct 2015 07:28:00 GMT", new Date())).toBe(0);
  });

  it("returns null when Retry-After is neither seconds nor a date", () => {
    expect(parseRetryAfter("not a date", new Date())).toBeNull();
  });
});
