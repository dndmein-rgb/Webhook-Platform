import { deliveryDedupeKey, type DbClient, type TxClient } from "@whk/db";
import { endpointWantsEvent } from "@whk/domain";
import type { Logger } from "@whk/observability";
import { claimOutboxBatch, type ClaimedOutboxRow } from "./outbox-poller";

export type EnqueueFn = (deliveryId: string, trace?: Record<string, string>) => Promise<void>;

export interface FanoutDeps {
  db: DbClient;
  logger: Logger;
  enqueue: EnqueueFn;
  batchSize: number;
  maxAttempts: number;
}

interface EventPayloadShape {
  projectId: string;
  type: string;
}

interface PendingEnqueue {
  id: string;
  trace: Record<string, string> | undefined;
}

function isEventPayload(v: unknown): v is EventPayloadShape {
  if (typeof v !== "object" || v === null) return false;

  const r = v as Record<string, unknown>;

  return typeof r.projectId === "string" && typeof r.type === "string";
}

/**
 * Converts persisted trace context into an OpenTelemetry carrier.
 * Invalid or missing values produce undefined.
 */
function asCarrier(v: unknown): Record<string, string> | undefined {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return undefined;
  const out: Record<string, string> = {};
  for (const [k, val] of Object.entries(v)) {
    if (typeof val === "string") out[k] = val;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export class FanoutService {
  constructor(private readonly d: FanoutDeps) {}

  /** Returns the number of outbox rows processed in this batch. */
  async runOnce(): Promise<number> {
    const toEnqueue: PendingEnqueue[] = [];

    const processed = await claimOutboxBatch(
      this.d.db,
      this.d.batchSize,
      this.d.maxAttempts,
      async (tx, rows) => {
        for (const row of rows) {
          await this.fanOutRow(tx, row, toEnqueue);
        }
      },
    );

    // Enqueue only after the database transaction commits.
    // The reconciler recovers pending deliveries if a crash occurs here.
    for (const item of toEnqueue) {
      try {
        await this.d.enqueue(item.id, item.trace);
      } catch (err) {
        this.d.logger.error(
          { err, deliveryId: item.id },
          "enqueue failed; reconciler will recover",
        );
      }
    }

    return processed;
  }

  private async fanOutRow(
    tx: TxClient,
    row: ClaimedOutboxRow,
    out: PendingEnqueue[],
  ): Promise<void> {
    if (!isEventPayload(row.payload)) {
      await this.markFailed(tx, row.id, "malformed outbox payload");
      return;
    }

    const endpoints = await tx.endpoint.findMany({
      where: {
        projectId: row.payload.projectId,
        status: "active",
      },
      select: {
        id: true,
        eventTypes: true,
      },
    });

    const eventType = row.payload.type;

    const matched = endpoints.filter((e) => endpointWantsEvent(e.eventTypes, eventType));

    for (const endpoint of matched) {
      const dedupeKey = deliveryDedupeKey(row.eventId, endpoint.id);

      const inserted = await tx.$queryRaw<{ id: string }[]>`
        INSERT INTO deliveries (
          id,
          event_id,
          endpoint_id,
          dedupe_key,
          status,
          attempt_count,
          next_attempt_at,
          created_at,
          updated_at
        )
        VALUES (
          gen_random_uuid()::text,
          ${row.eventId},
          ${endpoint.id},
          ${dedupeKey},
          'pending',
          0,
          now(),
          now(),
          now()
        )
        ON CONFLICT (dedupe_key) DO NOTHING
        RETURNING id
      `;

      const created = inserted[0];

      if (created) {
        out.push({
          id: created.id,
          trace: asCarrier(row.traceContext),
        });
      }
    }

    await tx.outboxMessage.update({
      where: { id: row.id },
      data: {
        status: "published",
        publishedAt: new Date(),
      },
    });
  }

  private async markFailed(tx: TxClient, id: string, reason: string): Promise<void> {
    await tx.outboxMessage.update({
      where: { id },
      data: {
        status: "failed",
        lastError: reason,
        attempts: { increment: 1 },
      },
    });
  }
}
