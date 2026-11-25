import { Redis } from "ioredis";
import { createPrismaClient } from "@whk/db";
import { createDeliveryQueue } from "@whk/queue";
import { reapExpiredLeases } from "../maintenance/reaper";
import { reconcileOnce } from "../maintenance/reconciler";
import { refreshGauges } from "../maintenance/gauge";
import { createBreaker } from "../health/circuit-breaker";
import type { RoleContext, RoleHandle } from "./types";
import { pruneOnce } from "../maintenance/retention";

const GAUGE_MS = 15_000;
const REAP_MS = 30_000;
const RECONCILE_MS = 15_000;
const BREAKER_TICK_MS = 15_000;
const RETENTION_MS = 60 * 60_000; // hourly

export function startMaintenanceRole(ctx: RoleContext): Promise<RoleHandle> {
  const { env, logger, metrics } = ctx;

  const db = createPrismaClient(env.DATABASE_URL);
  const redisFactory = () => new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });
  const redis = redisFactory();
  const queue = createDeliveryQueue(redisFactory);
  const breaker = createBreaker({ db, redis, logger, probeTtlSeconds: 120 });

  const timers: NodeJS.Timeout[] = [];

  const every = (ms: number, fn: () => Promise<unknown>, name: string) => {
    const tick = () => {
      fn().catch((err: unknown) => {
        logger.error({ err, job: name }, "maintenance job failed");
      });
    };
    tick();
    timers.push(setInterval(tick, ms));
  };

  every(GAUGE_MS, () => refreshGauges(db, queue, metrics, new Date()), "gauges");
  every(REAP_MS, () => reapExpiredLeases({ db, logger, now: () => new Date() }), "reaper");
  every(RECONCILE_MS, () => reconcileOnce({ db, logger, queue, batchSize: 200 }), "reconciler");
  every(BREAKER_TICK_MS, () => breaker.tick(Date.now()), "breaker-tick");
  every(
    RETENTION_MS,
    () =>
      pruneOnce({
        db,
        logger,
        now: () => new Date(),
        attemptDays: env.RETENTION_ATTEMPT_DAYS,
        outboxDays: env.RETENTION_OUTBOX_DAYS,
        batchSize: env.RETENTION_BATCH_SIZE,
      }),
    "retention",
  );

  return Promise.resolve({
    stop: async (): Promise<void> => {
      for (const timer of timers) clearInterval(timer);
      await queue.close();
      await redis.quit();
      await db.$disconnect();
    },
  });
}
