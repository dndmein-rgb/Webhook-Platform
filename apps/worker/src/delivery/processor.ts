import type { DbClient } from "@whk/db";
import {
  classify,
  DEFAULT_BACKOFF,
  isExhausted,
  nextDelaySeconds,
  signPayload,
  type Classification,
} from "@whk/domain";
import { SpanKind, withRemoteParent, type Logger, type Metrics } from "@whk/observability";
import type { DeliveryJobData } from "@whk/queue";
import type { Dispatcher } from "undici";

import { send } from "./sender";
import { decryptSecret, type KeyRing } from "./secret-crypto";

type Release = () => Promise<void>;

/** Delay used when a gate is closed for an unknown duration (user pause). */
const USER_PAUSE_RECHECK_MS = 60_000;
const MIN_DEFER_MS = 250;

export interface ProcessorDeps {
  db: DbClient;
  logger: Logger;
  dispatcher: Dispatcher;
  keyRing: KeyRing;
  leaseMs: number;
  now: () => Date;
  metrics: Metrics;

  concurrency: {
    acquire: (endpointId: string) => Promise<Release>;
  };

  breaker: {
    acquireProbe: (endpointId: string) => Promise<Release | null>;
    record: (
      endpointId: string,
      event: { type: "success" } | { type: "failure"; nowMs: number },
    ) => Promise<void>;
  };

  rateLimiter: {
    take: (
      endpointId: string,
      limitPerMin: number,
      nowMs: number,
    ) => Promise<{
      allowed: boolean;
      retryAfterMs: number;
    }>;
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
  dedupeKey: string;
}

interface LoadedEndpoint {
  id: string;
  url: string;
  timeoutMs: number;
  status: "active" | "user_paused" | "paused" | "half_open" | "disabled";
  pausedUntil: Date | null;
  rateLimitPerMin: number | null;
  secrets: {
    id: string;
    version: number;
    ciphertext: string;
  }[];
}

type StateGate =
  { kind: "open" } | { kind: "defer"; delayMs: number } | { kind: "dead"; reason: string };

export function createProcessor(d: ProcessorDeps) {
  const random = d.random ?? Math.random;

  return async (job: { data: DeliveryJobData }): Promise<void> => {
    await withRemoteParent(job.data.trace, "delivery.process", SpanKind.CONSUMER, async () => {
      await processOne(d, job.data.deliveryId, random);
    });
  };
}

async function processOne(
  d: ProcessorDeps,
  deliveryId: string,
  random: () => number,
): Promise<void> {
  const claimed = await claim(d, deliveryId);

  if (!claimed) {
    d.logger.debug({ deliveryId }, "claim missed; skipping");
    return;
  }

  const endpoint = await loadEndpoint(d, claimed.endpointId);

  if (!endpoint) {
    await markDead(d, claimed.id, "endpoint_deleted", claimed.attemptCount);
    return;
  }

  // Gate 1: endpoint state. Skips never consume retry budget.
  const stateGate = gateByState(d, endpoint);

  if (stateGate.kind === "dead") {
    await markDead(d, claimed.id, stateGate.reason, claimed.attemptCount);
    return;
  }

  if (stateGate.kind === "defer") {
    await defer(d, claimed, stateGate.delayMs, "state");
    return;
  }

  // Gate 2: rate limit. Denied requests are rescheduled, not failed.
  if (endpoint.rateLimitPerMin !== null) {
    const decision = await d.rateLimiter.take(
      endpoint.id,
      endpoint.rateLimitPerMin,
      d.now().getTime(),
    );

    if (!decision.allowed) {
      await defer(d, claimed, Math.max(decision.retryAfterMs, MIN_DEFER_MS), "rl");
      return;
    }
  }

  // Gate 3: per-endpoint concurrency slot.
  const release = await d.concurrency.acquire(endpoint.id).catch(() => null);

  if (!release) {
    await defer(d, claimed, d.rescheduleDelayMs, "resched");
    return;
  }

  let releaseProbe: Release | null = null;

  try {
    // Gate 4: only one half-open probe in flight across all workers.
    if (endpoint.status === "half_open") {
      releaseProbe = await d.breaker.acquireProbe(endpoint.id);

      if (!releaseProbe) {
        await defer(d, claimed, 15_000, "probe");
        return;
      }
    }

    await attempt(d, claimed, endpoint, random);
  } finally {
    try {
      if (releaseProbe) {
        await releaseProbe();
      }
    } finally {
      await release();
    }
  }
}

function gateByState(d: ProcessorDeps, e: LoadedEndpoint): StateGate {
  switch (e.status) {
    case "active":
    case "half_open":
      return { kind: "open" };

    case "disabled":
      return { kind: "dead", reason: "endpoint_disabled" };

    case "user_paused":
      // Held until the owner resumes. Recheck periodically; budget untouched.
      return { kind: "defer", delayMs: USER_PAUSE_RECHECK_MS };

    case "paused": {
      const now = d.now().getTime();
      const until = e.pausedUntil?.getTime() ?? now + d.rescheduleDelayMs;

      return {
        kind: "defer",
        delayMs: Math.max(until - now, MIN_DEFER_MS),
      };
    }

    default: {
      const exhaustive: never = e.status;
      return exhaustive;
    }
  }
}

async function loadEndpoint(d: ProcessorDeps, id: string): Promise<LoadedEndpoint | null> {
  const row = await d.db.endpoint.findUnique({
    where: { id },
    include: {
      secrets: {
        where: {
          OR: [{ expiresAt: null }, { expiresAt: { gt: d.now() } }],
        },
      },
    },
  });

  return row;
}

async function claim(d: ProcessorDeps, deliveryId: string): Promise<ClaimedDelivery | null> {
  const lockedUntil = new Date(d.now().getTime() + d.leaseMs);

  const rows = await d.db.$queryRaw<
    {
      id: string;
      event_id: string;
      endpoint_id: string;
      attempt_count: number;
      dedupe_key: string;
    }[]
  >`
      UPDATE deliveries
      SET status = 'in_flight', locked_until = ${lockedUntil}, updated_at = now()
      WHERE id = ${deliveryId} AND status = 'pending' AND next_attempt_at <= now()
      RETURNING id, event_id, endpoint_id, attempt_count, dedupe_key
    `;

  const row = rows[0];

  if (!row) {
    return null;
  }

  return {
    id: row.id,
    eventId: row.event_id,
    endpointId: row.endpoint_id,
    attemptCount: row.attempt_count,
    dedupeKey: row.dedupe_key,
  };
}

async function attempt(
  d: ProcessorDeps,
  claimed: ClaimedDelivery,
  endpoint: LoadedEndpoint,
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

  const secrets = endpoint.secrets.map((s) =>
    decryptSecret(d.keyRing, s.ciphertext, `endpoint-secret:${endpoint.id}`),
  );

  const headers = {
    ...signPayload({
      messageId: claimed.id,
      timestampSeconds: Math.floor(d.now().getTime() / 1000),
      body,
      secrets,
    }),
    ...(claimed.dedupeKey.includes(":replay:") ? { "x-webhook-replay": "true" } : {}),
  };

  const result = await send({
    url: endpoint.url,
    headers,
    body,
    timeoutMs: endpoint.timeoutMs,
    dispatcher: d.dispatcher,
    now: d.now,
  });

  // Record latency for every actual HTTP attempt.
  d.metrics.attemptLatency.observe(
    {
      outcome:
        result.outcome.kind === "response" ? String(result.outcome.status) : result.outcome.kind,
    },
    result.latencyMs / 1000,
  );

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

  // Exactly one breaker outcome per real HTTP attempt.
  // Permanent 4xx, 3xx, and 410 are not treated as endpoint health failures.
  if (decision.action === "succeeded") {
    await d.breaker.record(endpoint.id, { type: "success" });
  } else if (decision.action === "retry") {
    d.metrics.endpointFailures.inc({
      reason: decision.reason.startsWith("http_")
        ? decision.reason
        : (decision.reason.split(":")[0] ?? "other"),
    });

    await d.breaker.record(endpoint.id, {
      type: "failure",
      nowMs: d.now().getTime(),
    });
  }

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
    case "succeeded":
      await d.db.delivery.update({
        where: { id: claimed.id },
        data: {
          status: "succeeded",
          attemptCount: attemptNo,
          lockedUntil: null,
        },
      });

      d.metrics.deliveriesTotal.inc({
        outcome: decision.action,
      });

      return;

    case "retry": {
      if (isExhausted(attemptNo, DEFAULT_BACKOFF)) {
        await markDead(d, claimed.id, `exhausted:${decision.reason}`, attemptNo);
        return;
      }

      const jitterSec = nextDelaySeconds(attemptNo, DEFAULT_BACKOFF, random);

      const delaySec =
        decision.retryAfterSeconds !== null
          ? Math.max(decision.retryAfterSeconds, jitterSec)
          : jitterSec;

      const delayMs = delaySec * 1000;

      await d.db.delivery.update({
        where: { id: claimed.id },
        data: {
          status: "pending",
          attemptCount: attemptNo,
          nextAttemptAt: new Date(d.now().getTime() + delayMs),
          lockedUntil: null,
        },
      });

      d.metrics.deliveriesTotal.inc({
        outcome: decision.action,
      });

      await d.enqueueDelayed(claimed.id, attemptNo, delayMs);

      return;
    }

    case "dead":
      await markDead(d, claimed.id, decision.reason, attemptNo);

      if (decision.disableEndpoint) {
        await d.db.endpoint.updateMany({
          where: {
            id: endpointId,
            status: {
              in: ["active", "half_open", "paused"],
            },
          },
          data: { status: "disabled" },
        });
      }

      return;

    case "failure_redirect":
      await markDead(d, claimed.id, "redirect_not_followed", attemptNo);
      return;

    default: {
      const exhaustive: never = decision;

      throw new Error(`unreachable classification: ${JSON.stringify(exhaustive)}`);
    }
  }
}

/** Releases the delivery to pending without consuming retry budget. */
async function defer(
  d: ProcessorDeps,
  claimed: ClaimedDelivery,
  delayMs: number,
  tag: string,
): Promise<void> {
  await d.db.delivery.update({
    where: { id: claimed.id },
    data: {
      status: "pending",
      nextAttemptAt: new Date(d.now().getTime() + delayMs),
      lockedUntil: null,
    },
  });

  await d.enqueueDelayed(claimed.id, claimed.attemptCount, delayMs, tag);
}

async function markDead(
  d: ProcessorDeps,
  id: string,
  reason: string,
  attemptNo: number,
): Promise<void> {
  await d.db.delivery.update({
    where: { id },
    data: {
      status: "dead",
      deadReason: reason,
      deadAt: d.now(),
      lockedUntil: null,
      attemptCount: attemptNo,
    },
  });

  d.metrics.deliveriesTotal.inc({
    outcome: "dead",
  });
}
