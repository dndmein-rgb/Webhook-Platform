import { Redis } from "ioredis";
import type { Dispatcher } from "undici";
import { createPrismaClient } from "@whk/db";
import { createDeliveryQueue, createDeliveryWorker, enqueueDelivery } from "@whk/queue";
import { createProcessor } from "../delivery/processor";
import { createSsrfAgent } from "../delivery/ssrf-agent";
import { createConcurrencyCap } from "../delivery/concurrency-cap";
import { loadKeyRing } from "../delivery/secret-crypto";
import type { RoleContext, RoleHandle } from "./types";

export function startDeliveryRole(ctx: RoleContext): Promise<RoleHandle> {
  const { env, logger } = ctx;
  const db = createPrismaClient(env.DATABASE_URL);
  const redisFactory = () => new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });
  const redis = redisFactory();

  const queue = createDeliveryQueue(redisFactory);
  const keyRing = loadKeyRing(env.SECRET_ENCRYPTION_KEYS);
  const dispatcher: Dispatcher = createSsrfAgent({
    allowPrivateNetworks: env.ENDPOINT_ALLOW_PRIVATE_NETWORKS,
    connectTimeoutMs: 5_000,
  });
  const cap = createConcurrencyCap(redis, env.PER_ENDPOINT_CONCURRENCY, 120);

  const processor = createProcessor({
    db,
    logger,
    dispatcher,
    keyRing,
    leaseMs: env.DELIVERY_LEASE_MS,
    now: () => new Date(),
    concurrency: cap,
    rescheduleDelayMs: 2_000,
    enqueueDelayed: async (deliveryId, attemptNo, delayMs, tag = "retry") => {
      await queue.add(
        "deliver",
        { deliveryId },
        { jobId: `${deliveryId}:${tag}:${String(attemptNo)}`, delay: delayMs },
      );
    },
  });

  const worker = createDeliveryWorker(redisFactory, processor, {
    concurrency: env.WORKER_CONCURRENCY,
    lockDuration: env.DELIVERY_LEASE_MS,
    stalledInterval: 30_000,
    maxStalledCount: 1,
  });

  worker.on("failed", (job, err) => {
    logger.error({ err, deliveryId: job?.data.deliveryId }, "delivery job failed");
  });

  return Promise.resolve({
    stop: async (): Promise<void> => {
      await worker.close();
      await queue.close();
      await dispatcher.close();
      await redis.quit();
      await db.$disconnect();
    },
  });
}

export { enqueueDelivery };
