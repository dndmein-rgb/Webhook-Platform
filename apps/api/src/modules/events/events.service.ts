import { randomUUID } from "node:crypto";
import { hashPayload } from "@whk/domain";
import type { Event, Prisma } from "@whk/db";
import type { PostgresOutboxBus } from "@whk/event-bus";
import { captureTraceContext } from "@whk/observability";
import { AppError } from "../../lib/errors.js";
import { decodeCursor, encodeCursor } from "../../lib/cursor.js";
import type { AuditService } from "../audit/audit.service.js";
import type { EventsRepository } from "./events.repository.js";

export const MAX_PAYLOAD_BYTES = 256 * 1024;
export const TEST_EVENT_TYPE = "test.ping";

/** Counts active endpoints in a project that would receive this event type. */
export type SubscriberCounter = (projectId: string, eventType: string) => Promise<number>;

export interface IngestResult {
  event: Event;
  replayed: boolean;
}

export interface ListEventsInput {
  cursor?: string | undefined;
  limit: number;
  type?: string | undefined;
  from?: Date | undefined;
  to?: Date | undefined;
}

export class EventsService {
  constructor(
    private readonly repo: EventsRepository,
    private readonly bus: PostgresOutboxBus,
    private readonly audit: AuditService,
    private readonly countSubscribers: SubscriberCounter,
  ) {}

  /**
   * Sends a test.ping through the real pipeline. Refuses when no active endpoint
   * subscribes to it, so the user never sees "success" with nothing delivered.
   */
  async sendTest(projectId: string, actorId: string): Promise<IngestResult> {
    const subscribers = await this.countSubscribers(projectId, TEST_EVENT_TYPE);
    if (subscribers === 0) {
      throw new AppError(
        422,
        "no_endpoints",
        "No active endpoint receives test.ping. Add an endpoint with event type * or test.*, then try again.",
      );
    }

    return this.ingest(
      projectId,
      null,
      {
        type: TEST_EVENT_TYPE,
        payload: { message: "Hello from the webhook platform", sentAt: new Date().toISOString() },
      },
      `test-${actorId}-${randomUUID()}`,
      actorId,
    );
  }

  async ingest(
    projectId: string,
    apiKeyId: string | null,
    input: { type: string; payload: unknown },
    idempotencyKey: string,
    actorId?: string,
  ): Promise<IngestResult> {
    const serialized = JSON.stringify(input.payload);
    if (Buffer.byteLength(serialized, "utf8") > MAX_PAYLOAD_BYTES) {
      throw new AppError(413, "payload_too_large", "Payload exceeds 256 KB");
    }

    const payload = input.payload as Prisma.InputJsonObject;
    const payloadHash = hashPayload(payload);

    const existing = await this.repo.findByIdempotencyKey(projectId, idempotencyKey);
    if (existing) return this.resolveReplay(existing, payloadHash);

    const created = await this.repo.createWithOutbox(
      { projectId, type: input.type, payload, payloadHash, idempotencyKey },
      (tx, eventId) =>
        this.bus.publish(tx, {
          eventId,
          topic: "events",
          key: projectId,
          payload: { projectId, type: input.type },
          traceContext: captureTraceContext(),
        }),
    );

    if (created) {
      await this.audit.record({
        actorType: actorId ? "user" : "api_key",
        actorId: actorId ?? apiKeyId ?? undefined,
        projectId,
        action: actorId ? "event.test" : "event.ingest",
        resource: "event",
        resourceId: created.id,
      });
      return { event: created, replayed: false };
    }

    const winner = await this.repo.findByIdempotencyKey(projectId, idempotencyKey);
    if (!winner) throw new AppError(409, "conflict", "Concurrent ingest conflict; retry");
    return this.resolveReplay(winner, payloadHash);
  }

  private resolveReplay(existing: Event, payloadHash: string): IngestResult {
    if (existing.payloadHash !== payloadHash) {
      throw new AppError(
        422,
        "idempotency_key_reused",
        "Idempotency key was already used with a different payload",
      );
    }
    return { event: existing, replayed: true };
  }

  async list(projectId: string, q: ListEventsInput) {
    const c = decodeCursor(q.cursor);
    const rows = await this.repo.listByProject(
      projectId,
      q.limit + 1,
      c ? { createdAt: new Date(c.createdAt), id: c.id } : null,
      { type: q.type, from: q.from, to: q.to },
    );
    const hasMore = rows.length > q.limit;
    const page = hasMore ? rows.slice(0, q.limit) : rows;
    const last = page.at(-1);
    return {
      data: page,
      nextCursor:
        hasMore && last
          ? encodeCursor({ createdAt: last.createdAt.toISOString(), id: last.id })
          : null,
    };
  }

  async get(projectId: string, id: string): Promise<Event> {
    const event = await this.repo.findOwned(projectId, id);
    if (!event) throw new AppError(404, "event_not_found", "Event not found");
    return event;
  }

  async delete(projectId: string, id: string, actorId: string): Promise<void> {
    if (!(await this.repo.deleteOwned(projectId, id))) {
      throw new AppError(404, "event_not_found", "Event not found");
    }
    await this.audit.record({
      actorType: "user",
      actorId,
      projectId,
      action: "event.delete",
      resource: "event",
      resourceId: id,
    });
  }
}
