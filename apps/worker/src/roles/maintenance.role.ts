import { createServer } from "node:http";
import { Redis } from "ioredis";
import { createPrismaClient } from "@whk/db";
import { createDeliveryQueue } from "@whk/queue";
import { createMetrics } from "@whk/observability";
import { reapExpiredLeases } from "../maintenance/reaper";
import { reconcileOnce } from "../maintenance/reconciler";
import { createBreaker } from "../health/circuit-breaker";
import type { RoleContext, RoleHandle } from "./types";
import { refreshGauges } from "../maintenance/gauge";

const RECONCILE_MS = 15_000;
const REAP_MS = 30_000;
const BREAKER_TICK_MS = 15_000;

export function startMaintenanceRole(ctx: RoleContext): Promise<RoleHandle> {
  const { env, logger } = ctx;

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

  every(15_000, () => refreshGauges(db, ctx.metrics, new Date()), "gauges");
  every(REAP_MS, () => reapExpiredLeases({ db, logger, now: () => new Date() }), "reaper");

  every(RECONCILE_MS, () => reconcileOnce({ db, logger, queue, batchSize: 200 }), "reconciler");

  every(BREAKER_TICK_MS, () => breaker.tick(Date.now()), "breaker-tick");

  // Metrics endpoint
  const metrics = createMetrics();

  const server = createServer((req, res) => {
    if (req.url !== "/metrics") {
      res.statusCode = 404;
      res.end();
      return;
    }

    void metrics.registry
      .metrics()
      .then((text) => {
        res.setHeader("content-type", metrics.registry.contentType);
        res.end(text);
      })
      .catch((err: unknown) => {
        logger.error({ err }, "failed to collect metrics");
        res.statusCode = 500;
        res.end("Failed to collect metrics");
      });
  });

  const metricsPort = Number(process.env.METRICS_PORT ?? 9464);
  server.listen(metricsPort);

  return Promise.resolve({
    stop: async (): Promise<void> => {
      for (const timer of timers) {
        clearInterval(timer);
      }

      await new Promise<void>((resolve, reject) => {
        server.close((err) => {
          if (err) {
            reject(err);
            return;
          }

          resolve();
        });
      });

      await queue.close();
      await redis.quit();
      await db.$disconnect();
    },
  });
}
