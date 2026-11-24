import { describe, expect, it, vi } from "vitest";
import { createProcessor, type ProcessorDeps } from "../../src/delivery/processor";

interface TestBreaker {
  acquireProbe: ProcessorDeps["breaker"]["acquireProbe"];
  record: ProcessorDeps["breaker"]["record"];
}

interface DeliveryUpdateArgs {
  where: Record<string, unknown>;
  data: Record<string, unknown>;
}

function createDeliveryUpdateMock() {
  return vi.fn((_args: DeliveryUpdateArgs) => Promise.resolve({}));
}

function createBreakerMock(): TestBreaker {
  return {
    acquireProbe: vi.fn(() => Promise.resolve(null)),
    record: vi.fn(() => Promise.resolve()),
  };
}

function build(endpoint: Record<string, unknown>) {
  const db = {
    $queryRaw: vi.fn(() =>
      Promise.resolve([
        {
          id: "d1",
          event_id: "ev",
          endpoint_id: "e1",
          attempt_count: 2,
        },
      ]),
    ),
    endpoint: {
      findUnique: vi.fn(() => Promise.resolve({ ...endpoint, secrets: [] })),
    },
    event: { findUniqueOrThrow: vi.fn() },
    deliveryAttempt: { create: vi.fn() },
    delivery: { update: createDeliveryUpdateMock() },
  };

  const send = vi.fn();
  const enqueueDelayed = vi.fn(() => Promise.resolve());

  const processor = createProcessor({
    db: db as never,
    logger: {
      debug: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    } as never,
    dispatcher: {} as never,
    keyRing: { keys: new Map() },
    leaseMs: 60_000,
    now: () => new Date(1_000_000),
    concurrency: {
      acquire: vi.fn(() => Promise.resolve(() => Promise.resolve())),
    },
    breaker: createBreakerMock(),
    rateLimiter: {
      take: vi.fn(() => Promise.resolve({ allowed: true, retryAfterMs: 0 })),
    },
    rescheduleDelayMs: 2000,
    enqueueDelayed,
    metrics: {
      deliveriesTotal: { inc: vi.fn() },
      attemptLatency: { observe: vi.fn() },
      endpointFailures: { inc: vi.fn() },
    } as never,
  });

  return { processor, db, send, enqueueDelayed };
}

describe("processor gates never consume retry budget", () => {
  it("defers a breaker-paused delivery without touching attempt_count", async () => {
    const future = new Date(1_000_000 + 60_000);

    const { processor, db, enqueueDelayed } = build({
      id: "e1",
      url: "https://x.example",
      timeoutMs: 1000,
      status: "paused",
      pausedUntil: future,
      rateLimitPerMin: null,
    });

    await processor({ data: { deliveryId: "d1" } });

    const updateCall = db.delivery.update.mock.calls[0];

    expect(updateCall?.[0].data).not.toHaveProperty("attemptCount");
    expect(updateCall?.[0].data.status).toBe("pending");

    expect(enqueueDelayed).toHaveBeenCalledWith("d1", 2, 60_000, "state");
  });

  it("defers a user-paused delivery without touching attempt_count", async () => {
    const { processor, db } = build({
      id: "e1",
      url: "https://x.example",
      timeoutMs: 1000,
      status: "user_paused",
      pausedUntil: null,
      rateLimitPerMin: null,
    });

    await processor({ data: { deliveryId: "d1" } });

    const updateCall = db.delivery.update.mock.calls[0];

    expect(updateCall?.[0].data).not.toHaveProperty("attemptCount");
  });

  it("marks a delivery to a disabled endpoint dead with a reason", async () => {
    const { processor, db } = build({
      id: "e1",
      url: "https://x.example",
      timeoutMs: 1000,
      status: "disabled",
      pausedUntil: null,
      rateLimitPerMin: null,
    });

    await processor({ data: { deliveryId: "d1" } });

    const updateCall = db.delivery.update.mock.calls[0];

    expect(updateCall?.[0].data).toMatchObject({
      status: "dead",
      deadReason: "endpoint_disabled",
    });
  });

  it("defers a rate-limited delivery by the bucket's retry-after", async () => {
    const db = {
      $queryRaw: vi.fn(() =>
        Promise.resolve([
          {
            id: "d1",
            event_id: "ev",
            endpoint_id: "e1",
            attempt_count: 0,
          },
        ]),
      ),
      endpoint: {
        findUnique: vi.fn(() =>
          Promise.resolve({
            id: "e1",
            url: "https://x.example",
            timeoutMs: 1000,
            status: "active",
            pausedUntil: null,
            rateLimitPerMin: 60,
            secrets: [],
          }),
        ),
      },
      event: { findUniqueOrThrow: vi.fn() },
      deliveryAttempt: { create: vi.fn() },
      delivery: { update: createDeliveryUpdateMock() },
    };

    const enqueueDelayed = vi.fn(() => Promise.resolve());

    const processor = createProcessor({
      db: db as never,
      logger: {
        debug: vi.fn(),
        warn: vi.fn(),
        error: vi.fn(),
      } as never,
      dispatcher: {} as never,
      keyRing: { keys: new Map() },
      leaseMs: 60_000,
      now: () => new Date(1_000_000),
      concurrency: {
        acquire: vi.fn(() => Promise.resolve(() => Promise.resolve())),
      },
      breaker: createBreakerMock(),
      rateLimiter: {
        take: vi.fn(() =>
          Promise.resolve({
            allowed: false,
            retryAfterMs: 1500,
          }),
        ),
      },
      rescheduleDelayMs: 2000,
      enqueueDelayed,
      metrics: {
        deliveriesTotal: { inc: vi.fn() },
        attemptLatency: { observe: vi.fn() },
        endpointFailures: { inc: vi.fn() },
      } as never,
    });

    await processor({ data: { deliveryId: "d1" } });

    expect(enqueueDelayed).toHaveBeenCalledWith("d1", 0, 1500, "rl");

    const updateCall = db.delivery.update.mock.calls[0];

    expect(updateCall?.[0].data).not.toHaveProperty("attemptCount");
  });
});
