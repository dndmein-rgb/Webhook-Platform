import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  DATABASE_URL: z.url(),
  REDIS_URL: z.url(),
  SHUTDOWN_TIMEOUT_MS: z.coerce.number().int().positive().default(10_000),
  OTEL_EXPORTER_OTLP_ENDPOINT: z.url().optional(),
  METRICS_PORT: z.coerce.number().int().min(1).max(65535).default(9464),
  WORKER_CONCURRENCY: z.coerce.number().int().min(1).max(200).default(20),
  PER_ENDPOINT_CONCURRENCY: z.coerce.number().int().min(1).max(50).default(3),
  DELIVERY_LEASE_MS: z.coerce.number().int().min(5_000).max(300_000).default(60_000),
  ENDPOINT_ALLOW_HTTP: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  ENDPOINT_ALLOW_PRIVATE_NETWORKS: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  SECRET_ENCRYPTION_KEYS: z.string().min(1),
  SECRET_ENCRYPTION_ACTIVE_KEY_ID: z.coerce.number().int().positive(),
  RETENTION_ATTEMPT_DAYS: z.coerce.number().int().min(1).max(3650).default(30),
  RETENTION_OUTBOX_DAYS: z.coerce.number().int().min(1).max(3650).default(7),
  RETENTION_BATCH_SIZE: z.coerce.number().int().min(100).max(10_000).default(1000),
});

export type WorkerEnv = z.infer<typeof schema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): WorkerEnv {
  const result = schema.safeParse(source);
  if (!result.success) {
    const lines = result.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`);
    throw new Error(`Invalid environment:\n${lines.join("\n")}`);
  }
  if (
    result.data.NODE_ENV === "production" &&
    (result.data.ENDPOINT_ALLOW_HTTP || result.data.ENDPOINT_ALLOW_PRIVATE_NETWORKS)
  ) {
    throw new Error(
      "ENDPOINT_ALLOW_HTTP and ENDPOINT_ALLOW_PRIVATE_NETWORKS must be false in production",
    );
  }
  return result.data;
}
