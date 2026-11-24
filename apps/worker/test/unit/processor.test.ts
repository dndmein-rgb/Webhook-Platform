import { describe, expect, it, vi } from "vitest";
import { createProcessor } from "../../src/delivery/processor";

function fakeDb(claimRows: unknown[][]) {
  let call = 0;
  return {
    $queryRaw: vi.fn(() => Promise.resolve(claimRows[call++] ?? [])),
    endpoint: {
      findUnique: vi.fn(() =>
        Promise.resolve({
          id: "e1",
          url: "https://x.example",
          timeoutMs: 1000,
          status: "active",
          secrets: [],
        }),
      ),
      updateMany: vi.fn(() => Promise.resolve({ count: 1 })),
    },
    event: {
      findUniqueOrThrow: vi.fn(() =>
        Promise.resolve({ id: "ev", type: "t", payload: {}, createdAt: new Date() }),
      ),
    },
    deliveryAttempt: { create: vi.fn(() => Promise.resolve({})) },
    delivery: { update: vi.fn(() => Promise.resolve({})) },
  };
}

const logger = { debug: vi.fn(), info: vi.fn(), error: vi.fn(), warn: vi.fn() } as never;

describe("delivery processor claim guard", () => {
  it("skips the send when the claim matches no row (redelivered job)", async () => {
    const db = fakeDb([[]]);
    const processor = createProcessor({
      db: db as never,
      logger,
      dispatcher: {} as never,
      keyRing: { keys: new Map() },
      leaseMs: 60_000,
      now: () => new Date(),
      concurrency: { acquire: vi.fn() as never },
      breaker: {
        acquireProbe: vi.fn(() => Promise.resolve(null)),
        record: vi.fn(() => Promise.resolve()),
      },
      rateLimiter: {
        take: vi.fn(() => Promise.resolve({ allowed: true, retryAfterMs: 0 })),
      },
      rescheduleDelayMs: 2000,
      enqueueDelayed: vi.fn(() => Promise.resolve()),
      metrics: {
        deliveriesTotal: { inc: vi.fn() },
        attemptLatency: { observe: vi.fn() },
        endpointFailures: { inc: vi.fn() },
      } as never,
    });

    await processor({ data: { deliveryId: "d1" } });

    expect(db.endpoint.findUnique).not.toHaveBeenCalled();
    expect(db.delivery.update).not.toHaveBeenCalled();
  });
});
