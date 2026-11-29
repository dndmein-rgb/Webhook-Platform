import { describe, expect, it } from "vitest";
import { DEFAULT_BREAKER, step, type BreakerSnapshot } from "../../src/index";

const cfg = { failureThreshold: 3, pauseMs: 1000, maxProbeFailures: 2 };
const fresh = (over: Partial<BreakerSnapshot> = {}): BreakerSnapshot => ({
  state: "active",
  consecutiveFailures: 0,
  probeFailures: 0,
  pausedUntilMs: null,
  ...over,
});

describe("breaker: active", () => {
  it("counts failures below the threshold without transitioning", () => {
    const r = step(fresh(), { type: "failure", nowMs: 0 }, cfg);
    expect(r.next.state).toBe("active");
    expect(r.next.consecutiveFailures).toBe(1);
    expect(r.transition.type).toBe("none");
  });

  it("trips to paused exactly at the threshold", () => {
    let s = fresh();
    s = step(s, { type: "failure", nowMs: 0 }, cfg).next;
    s = step(s, { type: "failure", nowMs: 0 }, cfg).next;
    const r = step(s, { type: "failure", nowMs: 500 }, cfg);
    expect(r.next.state).toBe("paused");
    expect(r.next.pausedUntilMs).toBe(1500);
    expect(r.transition).toEqual({ type: "paused", until: 1500 });
  });

  it("a success resets the consecutive failure count", () => {
    let s = fresh({ consecutiveFailures: 2 });
    s = step(s, { type: "success" }, cfg).next;
    expect(s.consecutiveFailures).toBe(0);
  });
});

describe("breaker: paused", () => {
  const paused = fresh({ state: "paused", pausedUntilMs: 1000 });

  it("ignores ticks before the deadline", () => {
    expect(step(paused, { type: "tick", nowMs: 999 }, cfg).transition.type).toBe("none");
  });

  it("moves to half_open at the deadline", () => {
    const r = step(paused, { type: "tick", nowMs: 1000 }, cfg);
    expect(r.next.state).toBe("half_open");
    expect(r.transition.type).toBe("half_open");
  });

  it("ignores failures and successes (no traffic should reach a paused breaker)", () => {
    expect(step(paused, { type: "success" }, cfg).next.state).toBe("paused");
    expect(step(paused, { type: "failure", nowMs: 5 }, cfg).next.state).toBe("paused");
  });
});

describe("breaker: half_open", () => {
  const probing = fresh({ state: "half_open" });

  it("recovers on a successful probe", () => {
    const r = step(probing, { type: "success" }, cfg);
    expect(r.next.state).toBe("active");
    expect(r.transition.type).toBe("recovered");
  });

  it("re-pauses on a failed probe below the probe limit", () => {
    const r = step(probing, { type: "failure", nowMs: 2000 }, cfg);
    expect(r.next.state).toBe("paused");
    expect(r.next.probeFailures).toBe(1);
    expect(r.next.pausedUntilMs).toBe(3000);
  });

  it("disables after maxProbeFailures failed probes", () => {
    const once = step(probing, { type: "failure", nowMs: 0 }, cfg).next;
    const halfAgain = { ...once, state: "half_open" as const };
    const r = step(halfAgain, { type: "failure", nowMs: 0 }, cfg);
    expect(r.next.state).toBe("disabled");
    expect(r.transition.type).toBe("disabled");
  });
});

describe("breaker: disabled", () => {
  const disabled = fresh({ state: "disabled" });

  it("ignores everything except manual resume", () => {
    expect(step(disabled, { type: "tick", nowMs: 1e12 }, cfg).next.state).toBe("disabled");
    expect(step(disabled, { type: "success" }, cfg).next.state).toBe("disabled");
    expect(step(disabled, { type: "manual_resume" }, cfg).next.state).toBe("active");
  });
});

describe("breaker: default config", () => {
  it("uses the documented defaults", () => {
    expect(DEFAULT_BREAKER.failureThreshold).toBe(10);
    expect(DEFAULT_BREAKER.maxProbeFailures).toBe(3);
  });
});

describe("state machine coverage gaps", () => {
  const cfg = { failureThreshold: 3, pauseMs: 1000, maxProbeFailures: 2 };
  const base = (over: Partial<BreakerSnapshot> = {}): BreakerSnapshot => ({
    state: "active",
    consecutiveFailures: 0,
    probeFailures: 0,
    pausedUntilMs: null,
    ...over,
  });

  it("active ignores tick and keeps manual_resume as a no-op recovery", () => {
    const s = base();
    expect(step(s, { type: "tick", nowMs: 1e12 }, cfg).transition.type).toBe("none");
    expect(step(s, { type: "manual_resume" }, cfg).next.state).toBe("active");
  });

  it("paused ignores a tick before the deadline and treats manual_resume as recovery", () => {
    const paused = base({ state: "paused", pausedUntilMs: null });
    expect(step(paused, { type: "tick", nowMs: 0 }, cfg).transition.type).toBe("none");
    expect(step(paused, { type: "manual_resume" }, cfg).transition.type).toBe("recovered");
  });

  it("half_open ignores a tick", () => {
    expect(
      step(base({ state: "half_open" }), { type: "tick", nowMs: 0 }, cfg).transition.type,
    ).toBe("none");
  });
});
