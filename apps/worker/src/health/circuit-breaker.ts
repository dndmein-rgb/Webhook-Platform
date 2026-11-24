import type { DbClient, Prisma, TxClient } from "@whk/db";
import {
  DEFAULT_BREAKER,
  step,
  type BreakerConfig,
  type BreakerEvent,
  type BreakerState,
} from "@whk/domain";
import type { Logger } from "@whk/observability";
import type { Redis } from "ioredis";

export interface BreakerDeps {
  db: DbClient;
  redis: Redis;
  logger: Logger;
  cfg?: BreakerConfig;
  /** Upper bound on one probe's lifetime. Must exceed the endpoint timeout. */
  probeTtlSeconds: number;
}

interface EndpointBreakerRow {
  status: BreakerState | "user_paused";
  consecutive_failures: number;
  probe_failures: number;
  paused_until: Date | null;
}

const PROBE_KEY = (id: string) => `breaker:probe:${id}`;

export function createBreaker(d: BreakerDeps) {
  const cfg = d.cfg ?? DEFAULT_BREAKER;

  async function auditTransition(
    tx: TxClient,
    endpointId: string,
    projectId: string,
    action: string,
    meta: Prisma.InputJsonObject,
  ): Promise<void> {
    await tx.auditLog.create({
      data: {
        actorType: "system",
        projectId,
        action,
        resource: "endpoint",
        resourceId: endpointId,
        meta,
      },
    });
  }

  return {
    /**
     * Applies one outcome to the breaker. Runs under a row lock so concurrent
     * outcomes for the same endpoint are serialized.
     */
    async record(endpointId: string, event: BreakerEvent): Promise<void> {
      await d.db.$transaction(async (tx) => {
        const rows = await tx.$queryRaw<(EndpointBreakerRow & { project_id: string })[]>`
          SELECT status, consecutive_failures, probe_failures, paused_until, project_id
          FROM endpoints WHERE id = ${endpointId} FOR UPDATE
        `;
        const row = rows[0];
        if (!row) return;

        // user_paused and disabled-by-410 are owned elsewhere; the breaker never
        // reads or writes them. Failures on a user-paused endpoint are not counted.
        if (row.status === "user_paused") return;

        const { next, transition } = step(
          {
            state: row.status,
            consecutiveFailures: row.consecutive_failures,
            probeFailures: row.probe_failures,
            pausedUntilMs: row.paused_until?.getTime() ?? null,
          },
          event,
          cfg,
        );

        if (transition.type === "none") {
          // Still persist counter changes (e.g. consecutive failures below threshold).
          if (
            next.consecutiveFailures !== row.consecutive_failures ||
            next.probeFailures !== row.probe_failures
          ) {
            await tx.endpoint.update({
              where: { id: endpointId },
              data: {
                consecutiveFailures: next.consecutiveFailures,
                probeFailures: next.probeFailures,
              },
            });
          }
          return;
        }

        await tx.endpoint.update({
          where: { id: endpointId },
          data: {
            status: next.state,
            consecutiveFailures: next.consecutiveFailures,
            probeFailures: next.probeFailures,
            pausedUntil: next.pausedUntilMs !== null ? new Date(next.pausedUntilMs) : null,
          },
        });

        await auditTransition(
          tx,
          endpointId,
          row.project_id,
          `endpoint.breaker.${transition.type}`,
          {
            from: row.status,
            to: next.state,
          },
        );

        d.logger.warn(
          { endpointId, from: row.status, to: next.state, transition: transition.type },
          "breaker transition",
        );
      });
    },

    /**
     * Moves paused endpoints whose deadline has passed to half_open.
     * Only rows with status = 'paused' are considered, so user pauses are untouched.
     */
    async tick(nowMs: number): Promise<number> {
      const due = await d.db.endpoint.findMany({
        where: { status: "paused", pausedUntil: { lte: new Date(nowMs) } },
        select: { id: true },
        take: 200,
      });
      for (const e of due) {
        await this.record(e.id, { type: "tick", nowMs });
      }
      return due.length;
    },

    /** Only one half-open probe in flight per endpoint. Returns a release fn, or null if busy. */
    async acquireProbe(endpointId: string): Promise<(() => Promise<void>) | null> {
      const key = PROBE_KEY(endpointId);
      const ok = await d.redis.set(key, "1", "EX", d.probeTtlSeconds, "NX");
      if (ok !== "OK") return null;
      let released = false;
      return async () => {
        if (released) return;
        released = true;
        await d.redis.del(key);
      };
    },
  };
}

export type Breaker = ReturnType<typeof createBreaker>;
