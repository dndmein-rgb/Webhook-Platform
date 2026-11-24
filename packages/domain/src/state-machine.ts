import { assertNever } from "./assert-never";

export type BreakerState = "active" | "paused" | "half_open" | "disabled";

export interface BreakerConfig {
  /** Consecutive failures that trip the breaker to paused. */
  failureThreshold: number;
  /** How long the breaker stays paused before a half-open probe. */
  pauseMs: number;
  /** Consecutive failed probes before disabling. */
  maxProbeFailures: number;
}

export const DEFAULT_BREAKER: BreakerConfig = {
  failureThreshold: 10,
  pauseMs: 5 * 60_000,
  maxProbeFailures: 3,
};

export interface BreakerSnapshot {
  state: BreakerState;
  consecutiveFailures: number;
  probeFailures: number;
  pausedUntilMs: number | null;
}

export type BreakerEvent =
  | { type: "success" }
  | { type: "failure"; nowMs: number }
  | { type: "tick"; nowMs: number }
  | { type: "manual_resume" };

export type BreakerTransition =
  | { type: "none" }
  | { type: "paused"; until: number }
  | { type: "half_open" }
  | { type: "recovered" }
  | { type: "disabled" };

export interface BreakerStep {
  next: BreakerSnapshot;
  transition: BreakerTransition;
}

/**
 * Pure. Given a snapshot and an event, returns the next snapshot and the
 * transition label the caller must audit. No I/O.
 */
export function step(
  s: BreakerSnapshot,
  e: BreakerEvent,
  cfg: BreakerConfig = DEFAULT_BREAKER,
): BreakerStep {
  const none = (next: BreakerSnapshot): BreakerStep => ({ next, transition: { type: "none" } });

  switch (s.state) {
    case "active": {
      if (e.type === "success") return none({ ...s, consecutiveFailures: 0 });
      if (e.type === "failure") {
        const n = s.consecutiveFailures + 1;
        if (n >= cfg.failureThreshold) {
          const until = e.nowMs + cfg.pauseMs;
          return {
            next: {
              ...s,
              state: "paused",
              consecutiveFailures: n,
              probeFailures: 0,
              pausedUntilMs: until,
            },
            transition: { type: "paused", until },
          };
        }
        return none({ ...s, consecutiveFailures: n });
      }
      return none(s);
    }

    case "paused": {
      if (e.type === "manual_resume") {
        return {
          next: { ...s, state: "active", consecutiveFailures: 0, pausedUntilMs: null },
          transition: { type: "recovered" },
        };
      }
      if (e.type === "tick" && s.pausedUntilMs !== null && e.nowMs >= s.pausedUntilMs) {
        return {
          next: { ...s, state: "half_open", pausedUntilMs: null },
          transition: { type: "half_open" },
        };
      }
      return none(s);
    }

    case "half_open": {
      if (e.type === "success") {
        return {
          next: { state: "active", consecutiveFailures: 0, probeFailures: 0, pausedUntilMs: null },
          transition: { type: "recovered" },
        };
      }
      if (e.type === "failure") {
        const pf = s.probeFailures + 1;
        if (pf >= cfg.maxProbeFailures) {
          return {
            next: { ...s, state: "disabled", probeFailures: pf },
            transition: { type: "disabled" },
          };
        }
        const until = e.nowMs + cfg.pauseMs;

        return {
          next: {
            ...s,
            state: "paused",
            probeFailures: pf,
            pausedUntilMs: until,
          },
          transition: { type: "paused", until },
        };
      }
      return none(s);
    }

    case "disabled": {
      if (e.type === "manual_resume") {
        return {
          next: { state: "active", consecutiveFailures: 0, probeFailures: 0, pausedUntilMs: null },
          transition: { type: "recovered" },
        };
      }
      return none(s);
    }

    default:
      return assertNever(s.state);
  }
}
