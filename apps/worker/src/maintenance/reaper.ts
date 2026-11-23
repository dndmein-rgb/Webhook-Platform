import type { DbClient } from "@whk/db";
import type { Logger } from "@whk/observability";

export interface ReaperDeps {
  db: DbClient;
  logger: Logger;
  now: () => Date;
}

/**
 * Resets in_flight rows whose lease has expired. A worker that died mid-send
 * releases its row here. The claim guard prevents a double send if the old worker
 * is merely slow and still finishes.
 */
export async function reapExpiredLeases(d: ReaperDeps): Promise<number> {
  const count = await d.db.$executeRaw`
    UPDATE deliveries
    SET status = 'pending',
        locked_until = NULL,
        next_attempt_at = now(),
        updated_at = now()
    WHERE status = 'in_flight' AND locked_until < now()
  `;
  if (count > 0) d.logger.warn({ count }, "reaped expired in_flight deliveries");
  return count;
}
