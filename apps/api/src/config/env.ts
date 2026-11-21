import { z } from "zod";
import { parseKeyRing } from "../lib/secret-crypto.js";

const booleanFlag = z
  .enum(["true", "false"])
  .default("false")
  .transform((v) => v === "true");

const schema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
      .default("info"),
    DATABASE_URL: z.url(),
    REDIS_URL: z.url(),
    SHUTDOWN_TIMEOUT_MS: z.coerce.number().int().positive().default(10_000),
    JWT_KID: z.string().min(1),
    JWT_PRIVATE_KEY_PEM: z
      .string()
      .min(1)
      .transform((v) => v.replaceAll("\\n", "\n")),
    JWT_PUBLIC_KEY_PEM: z
      .string()
      .min(1)
      .transform((v) => v.replaceAll("\\n", "\n")),
    CORS_ORIGINS: z
      .string()
      .default("")
      .transform((v) =>
        v
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      ),
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),

    SECRET_ENCRYPTION_KEYS: z.string().min(1),
    SECRET_ENCRYPTION_ACTIVE_KEY_ID: z.coerce.number().int().positive(),
    SECRET_ROTATION_GRACE_HOURS: z.coerce.number().int().min(0).max(168).default(24),
    ENDPOINT_ALLOW_HTTP: booleanFlag,
    ENDPOINT_ALLOW_PRIVATE_NETWORKS: booleanFlag,
  })
  .superRefine((env, ctx) => {
    if (
      env.NODE_ENV === "production" &&
      (env.ENDPOINT_ALLOW_HTTP || env.ENDPOINT_ALLOW_PRIVATE_NETWORKS)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["NODE_ENV"],
        message:
          "ENDPOINT_ALLOW_HTTP and ENDPOINT_ALLOW_PRIVATE_NETWORKS must be false in production",
      });
    }
    try {
      parseKeyRing(env.SECRET_ENCRYPTION_KEYS, env.SECRET_ENCRYPTION_ACTIVE_KEY_ID);
    } catch (err) {
      ctx.addIssue({
        code: "custom",
        path: ["SECRET_ENCRYPTION_KEYS"],
        message: err instanceof Error ? err.message : "invalid keyring",
      });
    }
  });

export type Env = z.infer<typeof schema>;

/** Takes the source as an argument so tests never depend on the real process.env. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = schema.safeParse(source);
  if (!result.success) {
    const lines = result.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`);
    throw new Error(`Invalid environment:\n${lines.join("\n")}`);
  }
  return result.data;
}
