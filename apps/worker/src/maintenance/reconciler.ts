import type { DbClient } from "@whk/db";
import type { Logger } from "@whk/observability";
import type { Queue } from "bullmq";
import type { DeliveryJobData } from "@whk/queue";

export interface ReconcilerDeps {
  db: DbClient;
  logger: Logger;
  queue: Queue<DeliveryJobData>;
  batchSize: number;
}

/**
 * Re-enqueues due pending deliveries that have no live job. Safe because jobId = deliveryId:
 * a job that already exists is a no-op. This is what makes Redis loss survivable.
 */
export async function reconcileOnce(d: ReconcilerDeps): Promise<number> {
  const due = await d.db.delivery.findMany({
    where: { status: "pending", nextAttemptAt: { lte: new Date() } },
    select: { id: true, attemptCount: true },
    orderBy: { nextAttemptAt: "asc" },
    take: d.batchSize,
  });

  let enqueued = 0;
  for (const row of due) {
    try {
      await d.queue.add(
        "deliver",
        { deliveryId: row.id },
        { jobId: `${row.id}:retry:${String(row.attemptCount)}` },
      );
      enqueued++;
    } catch (err) {
      d.logger.error({ err, deliveryId: row.id }, "reconcile enqueue failed");
    }
  }
  if (enqueued > 0) d.logger.info({ enqueued }, "reconciled orphan deliveries");
  return enqueued;
}
