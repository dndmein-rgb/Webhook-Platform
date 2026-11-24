import type { DbClient } from "@whk/db";
import {
  classify,
  DEFAULT_BACKOFF,
  isExhausted,
  nextDelaySeconds,
  signPayload,
  type Classification,
} from "@whk/domain";
import type { Logger } from "@whk/observability";
import type { DeliveryJobData } from "@whk/queue";
import { send } from "./sender";
import type { Dispatcher } from "undici";
import { decryptSecret, type KeyRing } from "./secret-crypto";

export interface ProcessorDeps {
  db: DbClient;
  logger: Logger;
  dispatcher: Dispatcher;
  keyRing: KeyRing;
  leaseMs: number;
  now: () => Date;
  concurrency: {
    acquire: (endpointId: string) => Promise<() => Promise<void>>;
  };
  rescheduleDelayMs: number;
  enqueueDelayed: (
    deliveryId: string,
    attemptNo: number,
    delayMs: number,
    tag?: string,
  ) => Promise<void>;
  random?: () => number;
}

interface ClaimedDelivery {
  id: string;
  eventId: string;
  endpointId: string;
  attemptCount: number;
}

export function createProcessor(d: ProcessorDeps) {
  const random = d.random ?? Math.random;

  return async (job: { data: DeliveryJobData }): Promise<void> => {
    const deliveryId = job.data.deliveryId;

    // 1. Claim delivery.
    const claimed = await claim(d, deliveryId);

    if (!claimed) {
      d.logger.debug({ deliveryId }, "claim missed; skipping");
      return;
    }

    // 2. Check endpoint state.
    const endpoint = await d.db.endpoint.findUnique({
      where: { id: claimed.endpointId },
      include: {
        secrets: {
          where: {
            OR: [{ expiresAt: null }, { expiresAt: { gt: d.now() } }],
          },
        },
      },
    });

    if (!endpoint) {
      await markDead(d, claimed.id, "endpoint_deleted", false);
      return;
    }

    if (endpoint.status !== "active") {
      await releaseToPending(d, claimed.id, d.now(), false);
      return;
    }

    // 3. Acquire per-endpoint concurrency slot.
    const release = await d.concurrency.acquire(endpoint.id).catch(() => null);

    if (!release) {
      await releaseToPending(
        d,
        claimed.id,
        new Date(d.now().getTime() + d.rescheduleDelayMs),
        false,
      );

      await d.enqueueDelayed(claimed.id, claimed.attemptCount, d.rescheduleDelayMs, "resched");

      return;
    }

    try {
      await attempt(d, claimed, endpoint, random);
    } finally {
      await release();
    }
  };
}

async function claim(d: ProcessorDeps, deliveryId: string): Promise<ClaimedDelivery | null> {
  const lockedUntil = new Date(d.now().getTime() + d.leaseMs);

  const rows = await d.db.$queryRaw<
    {
      id: string;
      event_id: string;
      endpoint_id: string;
      attempt_count: number;
    }[]
  >`
    UPDATE deliveries
    SET status = 'in_flight',
        locked_until = ${lockedUntil},
        updated_at = now()
    WHERE id = ${deliveryId}
      AND status = 'pending'
      AND next_attempt_at <= now()
    RETURNING id, event_id, endpoint_id, attempt_count
  `;

  const row = rows[0];

  if (!row) return null;

  return {
    id: row.id,
    eventId: row.event_id,
    endpointId: row.endpoint_id,
    attemptCount: row.attempt_count,
  };
}

async function attempt(
  d: ProcessorDeps,
  claimed: ClaimedDelivery,
  endpoint: {
    id: string;
    url: string;
    timeoutMs: number;
    secrets: {
      id: string;
      version: number;
      ciphertext: string;
    }[];
  },
  random: () => number,
): Promise<void> {
  const event = await d.db.event.findUniqueOrThrow({
    where: { id: claimed.eventId },
  });

  const body = JSON.stringify({
    id: event.id,
    type: event.type,
    data: event.payload,
    createdAt: event.createdAt,
  });

  const plaintextSecrets = endpoint.secrets.map((s) =>
    decryptSecret(d.keyRing, s.ciphertext, `endpoint-secret:${endpoint.id}`),
  );

  const nowSec = Math.floor(d.now().getTime() / 1000);

  const headers = signPayload({
    messageId: claimed.id,
    timestampSeconds: nowSec,
    body,
    secrets: plaintextSecrets,
  });

  const result = await send({
    url: endpoint.url,
    headers,
    body,
    timeoutMs: endpoint.timeoutMs,
    dispatcher: d.dispatcher,
    now: d.now,
  });

  const attemptNo = claimed.attemptCount + 1;

  await d.db.deliveryAttempt.create({
    data: {
      deliveryId: claimed.id,
      attemptNo,
      statusCode: result.outcome.kind === "response" ? result.outcome.status : null,
      latencyMs: result.latencyMs,
      responseBody: result.responseBody,
      errorType: result.outcome.kind === "response" ? null : result.outcome.kind,
    },
  });

  const decision: Classification = classify(result.outcome);

  await applyDecision(d, claimed, attemptNo, endpoint.id, decision, random);
}

async function applyDecision(
  d: ProcessorDeps,
  claimed: ClaimedDelivery,
  attemptNo: number,
  endpointId: string,
  decision: Classification,
  random: () => number,
): Promise<void> {
  switch (decision.action) {
    case "succeeded": {
      await d.db.delivery.update({
        where: { id: claimed.id },
        data: {
          status: "succeeded",
          attemptCount: attemptNo,
          lockedUntil: null,
        },
      });
      return;
    }

    case "retry": {
      if (isExhausted(attemptNo, DEFAULT_BACKOFF)) {
        await markDead(d, claimed.id, `exhausted:${decision.reason}`, false, attemptNo);
        return;
      }

      const delaySeconds =
        decision.retryAfterSeconds !== null
          ? Math.max(
              decision.retryAfterSeconds,
              nextDelaySeconds(attemptNo, DEFAULT_BACKOFF, random),
            )
          : nextDelaySeconds(attemptNo, DEFAULT_BACKOFF, random);

      const delayMs = delaySeconds * 1000;
      const nextAt = new Date(d.now().getTime() + delayMs);

      await d.db.delivery.update({
        where: { id: claimed.id },
        data: {
          status: "pending",
          attemptCount: attemptNo,
          nextAttemptAt: nextAt,
          lockedUntil: null,
        },
      });

      await d.enqueueDelayed(claimed.id, attemptNo, delayMs);
      return;
    }

    case "dead": {
      await markDead(d, claimed.id, decision.reason, decision.disableEndpoint, attemptNo);

      if (decision.disableEndpoint) {
        await d.db.endpoint.updateMany({
          where: {
            id: endpointId,
            status: "active",
          },
          data: {
            status: "disabled",
          },
        });
      }
      return;
    }

    case "failure_redirect": {
      await markDead(d, claimed.id, "redirect_not_followed", false, attemptNo);
      return;
    }

    default:
      throw new Error("unreachable classification");
  }
}

async function markDead(
  d: ProcessorDeps,
  id: string,
  reason: string,
  _disableEndpoint: boolean,
  attemptNo?: number,
): Promise<void> {
  await d.db.delivery.update({
    where: { id },
    data: {
      status: "dead",
      deadReason: reason,
      deadAt: d.now(),
      lockedUntil: null,
      ...(attemptNo !== undefined && {
        attemptCount: attemptNo,
      }),
    },
  });
}

async function releaseToPending(
  d: ProcessorDeps,
  id: string,
  nextAt: Date,
  consumeBudget: boolean,
): Promise<void> {
  await d.db.delivery.update({
    where: { id },
    data: {
      status: "pending",
      nextAttemptAt: nextAt,
      lockedUntil: null,
      ...(consumeBudget ? { attemptCount: { increment: 1 } } : {}),
    },
  });
}
