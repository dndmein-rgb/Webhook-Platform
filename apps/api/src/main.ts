import { Redis } from "ioredis";
import { createPrismaClient } from "@whk/db";
import { createLogger, createMetrics, initTracing } from "@whk/observability";
import { createApp } from "./app.js";
import { loadEnv } from "./config/env.js";
import { ApiKeysRepository } from "./modules/api-keys/api-keys.repository.js";
import { ApiKeysService } from "./modules/api-keys/api-keys.service.js";
import { AuditRepository } from "./modules/audit/audit.repository.js";
import { AuditService } from "./modules/audit/audit.service.js";
import { AuthRepository } from "./modules/auth/auth.repository.js";
import { AuthService } from "./modules/auth/auth.service.js";
import { LoginLockout } from "./modules/auth/lockout.js";
import { getDummyHash } from "./modules/auth/password.js";
import { createAccessTokenService } from "./modules/auth/tokens.js";
import { ProjectsRepository } from "./modules/projects/projects.repository.js";
import { ProjectsService } from "./modules/projects/projects.service.js";
import { parseKeyRing } from "./lib/secret-crypto.js";
import { systemResolver } from "./modules/endpoints/endpoint-address.js";
import { EndpointsRepository } from "./modules/endpoints/endpoints.repository.js";
import { EndpointsService } from "./modules/endpoints/endpoints.service.js";
import { PostgresOutboxBus } from "@whk/event-bus";
import { EventsService } from "./modules/events/events.service.js";
import { EventsRepository } from "./modules/events/events.repository.js";
import { ReplayService } from "./modules/replay/replay.service.js";
import { DeliveriesService } from "./modules/deliveries/deliveries.service.js";
import { DeliveriesRepository } from "./modules/deliveries/deliveries.repository.js";
import { endpointWantsEvent } from "@whk/domain";

async function main(): Promise<void> {
  // Fail fast: an invalid env stops startup before any connection is opened.
  const env = loadEnv(process.env);
  // Must run before any span is created, so it sits before app wiring.
  const tracing = initTracing({ otlpEndpoint: env.OTEL_EXPORTER_OTLP_ENDPOINT });
  const logger = createLogger({
    service: "api",
    level: env.LOG_LEVEL,
    pretty: process.env.LOG_PRETTY === "true",
  });

  const prisma = createPrismaClient(env.DATABASE_URL);
  const redis = new Redis(env.REDIS_URL, { maxRetriesPerRequest: 2 });

  // ioredis emits "error" events; without a listener, a dropped connection crashes the process.
  redis.on("error", (err: unknown) => {
    logger.error({ err }, "redis connection error");
  });
  // Verify dependencies before accepting traffic.
  await prisma.$queryRaw`SELECT 1`;
  await redis.ping();

  const accessTokens = await createAccessTokenService({
    kid: env.JWT_KID,
    privateKeyPem: env.JWT_PRIVATE_KEY_PEM,
    publicKeysPem: { [env.JWT_KID]: env.JWT_PUBLIC_KEY_PEM },
  });

  // Compute the dummy hash now so the first login doesn't pay the argon2 cost.
  await getDummyHash();

  // Wiring: each service gets its dependencies explicitly. No globals, no singletons.
  const audit = new AuditService(new AuditRepository(prisma));

  const endpoints = new EndpointsService({
    repo: new EndpointsRepository(prisma),
    audit,
    keyRing: parseKeyRing(env.SECRET_ENCRYPTION_KEYS, env.SECRET_ENCRYPTION_ACTIVE_KEY_ID),
    resolve: systemResolver,
    options: {
      allowHttp: env.ENDPOINT_ALLOW_HTTP,
      allowPrivateNetworks: env.ENDPOINT_ALLOW_PRIVATE_NETWORKS,
      graceHours: env.SECRET_ROTATION_GRACE_HOURS,
    },
  });

  const auth = new AuthService({
    repo: new AuthRepository(prisma),
    lockout: new LoginLockout(redis),
    accessTokens,
    audit,
    logger,
    getDummyHash,
  });

  const projects = new ProjectsService(new ProjectsRepository(prisma), audit);

  const apiKeys = new ApiKeysService(new ApiKeysRepository(prisma), audit, redis, logger);

  const events = new EventsService(
    new EventsRepository(prisma),
    new PostgresOutboxBus(),
    audit,
    async (projectId, eventType) => {
      const rows = await prisma.endpoint.findMany({
        where: { projectId, status: "active" },
        select: { eventTypes: true },
      });
      return rows.filter((r) => endpointWantsEvent(r.eventTypes, eventType)).length;
    },
  );
  const replay = new ReplayService(prisma, audit);

  const deliveries = new DeliveriesService(new DeliveriesRepository(prisma));
  const metrics = createMetrics();

  const app = createApp({
    env,
    logger,
    prisma,
    redis,
    accessTokens,
    auth,
    projects,
    apiKeys,
    endpoints,
    events,
    replay,
    deliveries,
    audit,
    metrics,
  });
  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, "api listening");
  });

  // Keep-alive timeouts must exceed typical load balancer idle timeouts (commonly 60s).
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;

  let shuttingDown = false;

  const shutdown = (signal: string): void => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, "shutdown started");

    // Hard deadline: if in-flight requests hang, exit anyway.
    const deadline = setTimeout(() => {
      logger.error("shutdown timed out, forcing exit");
      process.exit(1);
    }, 10_000);
    deadline.unref();

    // Stop accepting connections and let in-flight requests finish.
    server.close(() => {
      void (async () => {
        try {
          await redis.quit();
          await tracing.shutdown(); // flushes buffered spans before exit
          await prisma.$disconnect();
          logger.info("shutdown complete");
          process.exit(0);
        } catch (err) {
          logger.error({ err }, "error during shutdown");
          process.exit(1);
        }
      })();
    });

    // Node 19+ closes idle keep-alive sockets here, so close() doesn't wait on them.
    server.closeIdleConnections();
  };

  process.on("SIGTERM", () => {
    shutdown("SIGTERM");
  });
  process.on("SIGINT", () => {
    shutdown("SIGINT");
  });

  // Crash-only on programmer errors. Log, then exit so the orchestrator restarts a clean process.
  process.on("unhandledRejection", (reason) => {
    logger.fatal({ err: reason }, "unhandled promise rejection");
    process.exit(1);
  });
  process.on("uncaughtException", (err) => {
    logger.fatal({ err }, "uncaught exception");
    process.exit(1);
  });
}

main().catch((err: unknown) => {
  // The logger may not exist yet if env validation failed, so use stderr.
  console.error("api failed to start", err);
  process.exit(1);
});
