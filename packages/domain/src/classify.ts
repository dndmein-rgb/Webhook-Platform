import { assertNever } from "./assert-never";

export type TransportOutcome =
  | { kind: "response"; status: number; retryAfterSeconds: number | null }
  | { kind: "timeout" }
  | { kind: "network_error"; code: string }
  | { kind: "blocked_address" }
  | { kind: "body_too_large" };

export type Classification =
  | { action: "succeeded" }
  | { action: "retry"; reason: string; retryAfterSeconds: number | null }
  | { action: "dead"; reason: string; disableEndpoint: boolean }
  | { action: "failure_redirect" };

export function classify(outcome: TransportOutcome): Classification {
  switch (outcome.kind) {
    case "timeout":
      return { action: "retry", reason: "timeout", retryAfterSeconds: null };
    case "network_error":
      return { action: "retry", reason: `network:${outcome.code}`, retryAfterSeconds: null };
    case "blocked_address":
      // Blocked at connect time (DNS rebinding defence). Not retryable: the target is unsafe.
      return { action: "dead", reason: "blocked_address", disableEndpoint: false };
    case "body_too_large":
      return { action: "dead", reason: "response_body_too_large", disableEndpoint: false };
    case "response":
      return classifyStatus(outcome.status, outcome.retryAfterSeconds);
    default:
      return assertNever(outcome);
  }
}

function classifyStatus(status: number, retryAfterSeconds: number | null): Classification {
  if (status >= 200 && status <= 299) return { action: "succeeded" };

  if (status >= 300 && status <= 399) {
    return { action: "failure_redirect" };
  }

  if (status === 410) {
    return { action: "dead", reason: "gone", disableEndpoint: true };
  }

  if (status === 408 || status === 425 || status === 429 || (status >= 500 && status <= 599)) {
    return { action: "retry", reason: `http_${String(status)}`, retryAfterSeconds };
  }

  if (status >= 400 && status <= 499) {
    return { action: "dead", reason: `http_${String(status)}`, disableEndpoint: false };
  }

  return { action: "dead", reason: `unexpected_status_${String(status)}`, disableEndpoint: false };
}

/** Parses Retry-After as delta-seconds or HTTP-date. Returns null when unusable. */
export function parseRetryAfter(value: string | undefined, now: Date): number | null {
  if (value === undefined) return null;
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) {
    const n = Number(trimmed);
    return Number.isSafeInteger(n) ? n : null;
  }
  const at = Date.parse(trimmed);
  if (Number.isNaN(at)) return null;
  const seconds = Math.ceil((at - now.getTime()) / 1000);
  return Math.max(0, seconds);
}
