import { describe, expect, it, vi } from "vitest";
import { createBreaker } from "../../src/health/circuit-breaker";

function fakeDeps(row: Record<string, unknown> | null) {
  const tx = {
    $queryRaw: vi.fn(() => Promise.resolve(row ? [row] : [])),

    endpoint: {
      update: vi.fn((_args: { where: { id: string }; data: { status: string } }) =>
        Promise.resolve({}),
      ),
    },

    auditLog: {
      create: vi.fn(() => Promise.resolve({})),
    },
  };

  const db = {
    $transaction: vi.fn((fn: (t: typeof tx) => Promise<void>) => fn(tx)),

    endpoint: {
      findMany: vi.fn(() => Promise.resolve([])),
    },
  };

  const redis = {
    set: vi.fn<() => Promise<"OK" | null>>(() => Promise.resolve("OK")),
    del: vi.fn(() => Promise.resolve(1)),
  };

  const logger = {
    warn: vi.fn(),
  };

  return { db, tx, redis, logger };
}

describe("breaker record", () => {
  it("does nothing for a user-paused endpoint", async () => {
    const d = fakeDeps({
      status: "user_paused",
      consecutive_failures: 0,
      probe_failures: 0,
      paused_until: null,
      project_id: "p1",
    });

    const b = createBreaker({
      db: d.db as never,
      redis: d.redis as never,
      logger: d.logger as never,
      probeTtlSeconds: 60,
    });

    await b.record("e1", { type: "failure", nowMs: 0 });

    expect(d.tx.endpoint.update).not.toHaveBeenCalled();
    expect(d.tx.auditLog.create).not.toHaveBeenCalled();
  });

  it("writes exactly one audit row when the breaker trips", async () => {
    const d = fakeDeps({
      status: "active",
      consecutive_failures: 9,
      probe_failures: 0,
      paused_until: null,
      project_id: "p1",
    });

    const b = createBreaker({
      db: d.db as never,
      redis: d.redis as never,
      logger: d.logger as never,
      probeTtlSeconds: 60,
    });

    await b.record("e1", { type: "failure", nowMs: 0 });

    expect(d.tx.auditLog.create).toHaveBeenCalledTimes(1);
    expect(d.tx.endpoint.update).toHaveBeenCalledTimes(1);

    const updateCall = d.tx.endpoint.update.mock.calls[0];

    expect(updateCall?.[0].data).toMatchObject({
      status: "paused",
    });
  });
});

describe("probe lock", () => {
  it("grants a single probe and releases it", async () => {
    const d = fakeDeps(null);

    const b = createBreaker({
      db: d.db as never,
      redis: d.redis as never,
      logger: d.logger as never,
      probeTtlSeconds: 60,
    });

    const release = await b.acquireProbe("e1");

    expect(release).not.toBeNull();

    if (release) {
      await release();
    }

    expect(d.redis.del).toHaveBeenCalledWith("breaker:probe:e1");
  });

  it("returns null when a probe is already in flight", async () => {
    const d = fakeDeps(null);

    d.redis.set.mockResolvedValue(null);

    const b = createBreaker({
      db: d.db as never,
      redis: d.redis as never,
      logger: d.logger as never,
      probeTtlSeconds: 60,
    });

    expect(await b.acquireProbe("e1")).toBeNull();
  });
});
