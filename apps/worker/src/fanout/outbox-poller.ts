import type { DbClient, TxClient } from "@whk/db";

export interface ClaimedOutboxRow {
  id: string;
  eventId: string;
  topic: string;
  key: string;
  payload: unknown;
  attempts: number;
  traceContext: unknown;
}

export type ClaimWork = (tx: TxClient, rows: readonly ClaimedOutboxRow[]) => Promise<void>;

export async function claimOutboxBatch(
  db: DbClient,
  batchSize: number,
  maxAttempts: number,
  work: ClaimWork,
): Promise<number> {
  return db.$transaction(
    async (tx) => {
      const rows = await tx.$queryRaw<ClaimedOutboxRow[]>`
        SELECT id, event_id AS "eventId", topic, key, payload, attempts, trace_context AS "traceContext"
        FROM outbox_messages
        WHERE status = 'pending' AND attempts < ${maxAttempts}
        ORDER BY created_at
        LIMIT ${batchSize}
        FOR UPDATE SKIP LOCKED
      `;
      if (rows.length === 0) return 0;
      await work(tx, rows);
      return rows.length;
    },
    { maxWait: 2_000, timeout: 15_000 },
  );
}
