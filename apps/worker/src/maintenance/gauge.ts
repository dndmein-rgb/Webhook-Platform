import type { DbClient } from "@whk/db";
import { QUEUE_NAMES, type DeliveryJobData } from "@whk/queue";
import type { Metrics } from "@whk/observability";
import type { Queue } from "bullmq";

/** One cheap query per gauge. Indexed columns: (status, next_attempt_at), (status, created_at). */
export async function refreshGauges(
  db: DbClient,
  queue: Queue<DeliveryJobData>,
  m: Metrics,
  now: Date,
): Promise<void> {
  const [oldest] = await db.$queryRaw<{ age: number | null }[]>`
    SELECT EXTRACT(EPOCH FROM (${now}::timestamptz - MIN(next_attempt_at)))::float AS age
    FROM deliveries WHERE status = 'pending' AND next_attempt_at <= ${now}
  `;
  m.oldestPendingAgeSeconds.set(Math.max(0, oldest?.age ?? 0));

  const [outbox] = await db.$queryRaw<{ lag: number | null }[]>`
    SELECT EXTRACT(EPOCH FROM (${now}::timestamptz - MIN(created_at)))::float AS lag
    FROM outbox_messages WHERE status = 'pending'
  `;
  m.outboxLagSeconds.set(Math.max(0, outbox?.lag ?? 0));

  const dead = await db.delivery.count({ where: { status: "dead" } });
  m.dlqSize.set(dead);

  const waiting = await queue.getWaitingCount();
  m.queueDepth.set({ queue: QUEUE_NAMES.delivery }, waiting);
}
