import { Counter, Gauge, Histogram, Registry, collectDefaultMetrics } from "prom-client";

export interface Metrics {
  registry: Registry;
  deliveriesTotal: Counter<"outcome">;
  attemptLatency: Histogram<"outcome">;
  httpRequestDuration: Histogram<"method" | "route" | "status">;
  queueDepth: Gauge<"queue">;
  oldestPendingAgeSeconds: Gauge;
  outboxLagSeconds: Gauge;
  dlqSize: Gauge;
  endpointFailures: Counter<"endpoint_id">;
}

export function createMetrics(): Metrics {
  const registry = new Registry();
  collectDefaultMetrics({ register: registry });

  return {
    registry,
    deliveriesTotal: new Counter({
      name: "whk_deliveries_total",
      help: "Delivery attempt outcomes",
      labelNames: ["outcome"] as const,
      registers: [registry],
    }),
    attemptLatency: new Histogram({
      name: "whk_attempt_latency_seconds",
      help: "Latency of delivery attempts",
      labelNames: ["outcome"] as const,
      buckets: [0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30],
      registers: [registry],
    }),
    httpRequestDuration: new Histogram({
      name: "whk_http_request_duration_seconds",
      help: "API request latency by route template",
      labelNames: ["method", "route", "status"] as const,
      buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5],
      registers: [registry],
    }),
    queueDepth: new Gauge({
      name: "whk_queue_depth",
      help: "BullMQ waiting jobs",
      labelNames: ["queue"] as const,
      registers: [registry],
    }),
    oldestPendingAgeSeconds: new Gauge({
      name: "whk_oldest_pending_age_seconds",
      help: "Age of the oldest due pending delivery. Best single health signal.",
      registers: [registry],
    }),
    outboxLagSeconds: new Gauge({
      name: "whk_outbox_lag_seconds",
      help: "Age of the oldest unpublished outbox row",
      registers: [registry],
    }),
    dlqSize: new Gauge({
      name: "whk_dlq_size",
      help: "Deliveries in dead status",
      registers: [registry],
    }),
    endpointFailures: new Counter({
      name: "whk_endpoint_failures_total",
      help: "Retryable failures per endpoint. Label cardinality grows with endpoint count; see the note in the commit body.",
      labelNames: ["endpoint_id"] as const,
      registers: [registry],
    }),
  };
}
