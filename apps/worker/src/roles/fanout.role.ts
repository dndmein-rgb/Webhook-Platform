import { Redis } from "ioredis";
import { createPrismaClient } from "@whk/db";
import { createDeliveryQueue, enqueueDelivery } from "@whk/queue";
import { FanoutService } from "../fanout/fanout.service";
import type { RoleContext, RoleHandle } from "./types";

const IDLE_MS = 500;
const BUSY_MS = 0;

export function startFanoutRole(ctx: RoleContext): Promise<RoleHandle> {
  const { env, logger } = ctx;
  const db = createPrismaClient(env.DATABASE_URL);
  const redisFactory = () => new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });
  const queue = createDeliveryQueue(redisFactory);

  const service = new FanoutService({
    db,
    logger,
    enqueue: (deliveryId, trace) => enqueueDelivery(queue, deliveryId, trace).then(() => undefined),
    batchSize: 50,
    maxAttempts: 5,
  });

  let running = true;
  let timer: NodeJS.Timeout | undefined;

  const loop = async (): Promise<void> => {
    if (!running) return;
    let wait = IDLE_MS;
    try {
      const processed = await service.runOnce();
      if (processed > 0) wait = BUSY_MS; // drain backlog without sleeping
    } catch (err) {
      logger.error({ err }, "fanout iteration failed");
      wait = IDLE_MS * 4; // back off on DB errors
    }
    timer = setTimeout(() => void loop(), wait);
  };

  void loop();

  return Promise.resolve({
    stop: async (): Promise<void> => {
      running = false;
      if (timer) clearTimeout(timer);
      await queue.close();
      await db.$disconnect();
    },
  });
}
