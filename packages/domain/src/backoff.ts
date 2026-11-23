export interface BackoffPolicy {
  baseSeconds: number;
  capSeconds: number;
  maxAttempts: number;
}

export const DEFAULT_BACKOFF: BackoffPolicy = {
  baseSeconds: 30,
  capSeconds: 6 * 3600,
  maxAttempts: 8,
};

/**
 * Full jitter: uniform in [0, min(cap, base * 2^attempt)].
 * `attempt` is the number of attempts already made (1 after the first failure).
 * `random` is injected so tests are deterministic.
 */
export function nextDelaySeconds(
  attempt: number,
  policy: BackoffPolicy,
  random: () => number = Math.random,
): number {
  if (attempt < 1) throw new Error("attempt must be >= 1");
  const exp = Math.min(policy.capSeconds, policy.baseSeconds * 2 ** (attempt - 1));
  return Math.floor(random() * exp);
}

export function isExhausted(attemptCount: number, policy: BackoffPolicy): boolean {
  return attemptCount >= policy.maxAttempts;
}
