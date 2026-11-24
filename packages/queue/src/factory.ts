import { Queue, Worker, type Processor, type WorkerOptions, type QueueOptions } from "bullmq";
import type { Redis } from "ioredis";
import { QUEUE_NAMES } from "./names";
import { deliveryJobSchema, type DeliveryJobData } from "./payload";

/**
 * BullMQ requires a dedicated connection for blocking commands.
 * Callers pass a factory so each Queue/Worker gets its own connection.
 */
export type ConnectionFactory = () => Redis;

export function createDeliveryQueue(connection: ConnectionFactory): Queue<DeliveryJobData> {
  const opts: QueueOptions = {
    connection: connection(),
    defaultJobOptions: {
      // Postgres owns retry state. BullMQ must not retry on its own.
      attempts: 1,
      removeOnComplete: { count: 1_000 },
      removeOnFail: { count: 5_000 },
    },
  };
  return new Queue<DeliveryJobData>(QUEUE_NAMES.delivery, opts);
}

export function enqueueDelivery(
  queue: Queue<DeliveryJobData>,
  deliveryId: string,
  trace?: Record<string, string>,
): Promise<unknown> {
  const data = deliveryJobSchema.parse({ deliveryId, trace });
  // jobId = deliveryId makes enqueue idempotent: duplicate adds are no-ops.
  return queue.add("deliver", data, { jobId: deliveryId });
}

export function createDeliveryWorker(
  connection: ConnectionFactory,
  processor: Processor<DeliveryJobData>,
  opts: Pick<WorkerOptions, "concurrency" | "stalledInterval" | "maxStalledCount" | "lockDuration">,
): Worker<DeliveryJobData> {
  return new Worker<DeliveryJobData>(QUEUE_NAMES.delivery, processor, {
    connection: connection(),
    ...opts,
  });
}
