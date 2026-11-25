import type { DbClient } from "@whk/db";
import type { Logger } from "@whk/observability";

export interface RetentionDeps {
  db: DbClient;
  logger: Logger;
  now: () => Date;
  attemptDays: number;
  outboxDays: number;
  batchSize: number;
}

/**
 * Deletes in bounded batches. Each statement is its own short transaction,
 * so no single run holds row locks for long. Loops until a batch is smaller
 * than the batch size, then returns.
 */
export async function pruneOnce(d: RetentionDeps): Promise<{ attempts: number; outbox: number }> {
  const msDay = 86_400_000;
  const attemptCutoff = new Date(d.now().getTime() - d.attemptDays * msDay);
  const outboxCutoff = new Date(d.now().getTime() - d.outboxDays * msDay);

  let attempts = 0;
  for (;;) {
    const n = await d.db.$executeRaw`
      DELETE FROM delivery_attempts
      WHERE id IN (
        SELECT da.id
        FROM delivery_attempts da
        JOIN deliveries dl ON dl.id = da.delivery_id
        WHERE dl.status IN ('succeeded', 'dead')
          AND da.created_at < ${attemptCutoff}
        LIMIT ${d.batchSize}
      )
    `;
    attempts += n;
    if (n < d.batchSize) break;
  }

  let outbox = 0;
  for (;;) {
    const n = await d.db.$executeRaw`
      DELETE FROM outbox_messages
      WHERE id IN (
        SELECT id FROM outbox_messages
        WHERE status = 'published'
          AND published_at < ${outboxCutoff}
        LIMIT ${d.batchSize}
      )
    `;
    outbox += n;
    if (n < d.batchSize) break;
  }

  if (attempts + outbox > 0) {
    d.logger.info({ attempts, outbox }, "retention pruned rows");
  }
  return { attempts, outbox };
}
