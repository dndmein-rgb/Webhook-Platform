import { randomUUID } from "node:crypto";
import type { DbClient, Prisma } from "@whk/db";
import { AppError, NotFoundError } from "../../lib/errors.js";
import type { AuditService } from "../audit/audit.service.js";
import type { RequestMeta } from "../auth/auth.service.js";

export const MAX_EVENT_REPLAY_FANOUT = 500;
export const MAX_RANGE_REPLAY = 5_000;
export const MAX_DEAD_REPLAY = 500;

interface OriginalRow {
  id: string;
  eventId: string;
  endpointId: string;
}

export interface ReplayResult {
  replayId: string;
  deliveryIds: string[];
}

export interface ReplayDeadOptions {
  dryRun: boolean;
  limit: number;
}

export interface ReplayDeadResult {
  /** Dead deliveries that match the endpoint, before the cap. */
  matched: number;
  /** The cap that applies to this request. */
  limit: number;
  /** How many will be (or would be) replayed: min(matched, limit). */
  willReplay: number;
  dryRun: boolean;
  replayId: string | null;
  deliveryIds: string[];
}

export class ReplayService {
  constructor(
    private readonly db: DbClient,
    private readonly audit: AuditService,
  ) {}

  /** Replay one delivery. Creates a new row; the original is never mutated. */
  async replayDelivery(
    projectId: string,
    deliveryId: string,
    actorId: string,
    meta: RequestMeta,
  ): Promise<ReplayResult> {
    const original = await this.db.delivery.findFirst({
      where: { id: deliveryId, endpoint: { projectId } },
      select: { id: true, eventId: true, endpointId: true },
    });
    if (!original) throw new NotFoundError("Delivery not found");
    return this.createReplay([original], projectId, actorId, meta);
  }

  /** Replay every delivery for an event. Capped so one call cannot flood a receiver. */
  async replayEvent(
    projectId: string,
    eventId: string,
    actorId: string,
    meta: RequestMeta,
  ): Promise<ReplayResult> {
    const rows = await this.db.delivery.findMany({
      where: { eventId, endpoint: { projectId } },
      select: { id: true, eventId: true, endpointId: true },
      take: MAX_EVENT_REPLAY_FANOUT + 1,
    });
    if (rows.length === 0) throw new NotFoundError("Event not found or has no deliveries");
    if (rows.length > MAX_EVENT_REPLAY_FANOUT) {
      throw new AppError(
        422,
        "replay_too_large",
        `Event has more than ${String(MAX_EVENT_REPLAY_FANOUT)} deliveries`,
      );
    }
    return this.createReplay(rows, projectId, actorId, meta);
  }

  /**
   * Replays dead deliveries for one endpoint, oldest first, capped at `limit`.
   * With dryRun, returns the count that would be replayed and creates nothing.
   */
  async replayDeadForEndpoint(
    projectId: string,
    endpointId: string,
    opts: ReplayDeadOptions,
    actorId: string,
    meta: RequestMeta,
  ): Promise<ReplayDeadResult> {
    const limit = Math.min(opts.limit, MAX_DEAD_REPLAY);
    const where: Prisma.DeliveryWhereInput = {
      endpointId,
      endpoint: { projectId },
      status: "dead",
    };

    const matched = await this.db.delivery.count({ where });
    const willReplay = Math.min(matched, limit);

    if (opts.dryRun || willReplay === 0) {
      return { matched, limit, willReplay, dryRun: opts.dryRun, replayId: null, deliveryIds: [] };
    }

    const rows = await this.db.delivery.findMany({
      where,
      select: { id: true, eventId: true, endpointId: true },
      orderBy: { createdAt: "asc" },
      take: willReplay,
    });
    const result = await this.createReplay(rows, projectId, actorId, meta);
    return {
      matched,
      limit,
      willReplay: rows.length,
      dryRun: false,
      replayId: result.replayId,
      deliveryIds: result.deliveryIds,
    };
  }

  /** Replay every delivery for an endpoint created in [from, to]. Hard-capped. */
  async replayRange(
    projectId: string,
    endpointId: string,
    from: Date,
    to: Date,
    actorId: string,
    meta: RequestMeta,
  ): Promise<ReplayResult> {
    const rows = await this.db.delivery.findMany({
      where: {
        endpoint: { id: endpointId, projectId },
        status: "dead",
        createdAt: { gte: from, lte: to },
      },
      select: { id: true, eventId: true, endpointId: true },
      take: MAX_RANGE_REPLAY + 1,
    });
    if (rows.length > MAX_RANGE_REPLAY) {
      throw new AppError(
        422,
        "replay_range_too_large",
        `Range exceeds ${String(MAX_RANGE_REPLAY)} deliveries`,
      );
    }
    if (rows.length === 0) throw new NotFoundError("No deliveries in range");
    return this.createReplay(rows, projectId, actorId, meta);
  }

  private async createReplay(
    originals: OriginalRow[],
    projectId: string,
    actorId: string,
    meta: RequestMeta,
  ): Promise<ReplayResult> {
    const replayId = randomUUID();

    const created = await this.db.$transaction(
      originals.map((o) =>
        this.db.delivery.create({
          data: {
            eventId: o.eventId,
            endpointId: o.endpointId,
            replayOfId: o.id,
            dedupeKey: `${o.eventId}:${o.endpointId}:replay:${replayId}`,
            status: "pending",
            attemptCount: 0,
            nextAttemptAt: new Date(),
          },
          select: { id: true },
        }),
      ),
    );

    await this.audit.record({
      actorType: "user",
      actorId,
      projectId,
      action: "delivery.replay",
      resource: "delivery",
      meta: { replayId, count: created.length },
      ...meta,
    });

    return { replayId, deliveryIds: created.map((c) => c.id) };
  }
}
