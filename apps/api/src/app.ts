import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";

import type { Redis } from "ioredis";
import type { DbClient } from "@whk/db";
import type { Logger, Metrics } from "@whk/observability";
import type { Env } from "./config/env.js";

import { AppError } from "./lib/errors.js";

import { authenticateUser } from "./middleware/authenticate-user.js";
import {
  requireApiKeyForProject,
  requireProjectOwner,
  requireScope,
} from "./middleware/authorize.js";
import { createErrorHandler } from "./middleware/error-handler.js";
import { createRateLimiter } from "./middleware/rate-limit.js";
import { requestContext } from "./middleware/request-context.js";

import { createApiKeysController } from "./modules/api-keys/api-keys.controller.js";
import { createApiKeysRouter } from "./modules/api-keys/api-keys.routes.js";
import type { ApiKeysService } from "./modules/api-keys/api-keys.service.js";

import { createAuthController } from "./modules/auth/auth.controller.js";
import { createAuthRouter } from "./modules/auth/auth.routes.js";
import { AUTH_RATE_LIMITS } from "./modules/auth/auth.rate-limits.js";
import type { AuthService } from "./modules/auth/auth.service.js";
import type { AccessTokenService } from "./modules/auth/tokens.js";

import { createHealthController } from "./modules/health/health.controller.js";
import { createHealthRouter } from "./modules/health/health.routes.js";
import { createHealthService } from "./modules/health/health.service.js";

import { createProjectsController } from "./modules/projects/projects.controller.js";
import { createProjectsRouter } from "./modules/projects/projects.routes.js";
import type { ProjectsService } from "./modules/projects/projects.service.js";
import type { EndpointsService } from "./modules/endpoints/endpoints.service.js";
import { createEndpointsController } from "./modules/endpoints/endpoints.controller.js";
import { createEndpointsRouter } from "./modules/endpoints/endpoints.routes.js";

import { createEventsController } from "./modules/events/events.controller.js";
import { createEventsRouter } from "./modules/events/events.routes.js";
import type { EventsService } from "./modules/events/events.service.js";
import { authenticateApiKey } from "./middleware/authenticate-api-key.js";
import { createReplayRouter } from "./modules/replay/replay.routes.js";
import type { ReplayService } from "./modules/replay/replay.service.js";
import type { DeliveriesService } from "./modules/deliveries/deliveries.service.js";
import { createDeliveriesRouter } from "./modules/deliveries/deliveries.routes.js";
import type { AuditService } from "./modules/audit/audit.service.js";
import { createAuditRouter } from "./modules/audit/audit.routes.js";
import path from "node:path";
import { fileURLToPath } from "node:url";

export interface AppDeps {
  env: Env;
  logger: Logger;
  prisma: DbClient;
  redis: Redis;
  accessTokens: AccessTokenService;
  auth: AuthService;
  projects: ProjectsService;
  apiKeys: ApiKeysService;
  endpoints: EndpointsService;
  events: EventsService;
  replay: ReplayService;
  deliveries: DeliveriesService;
  audit: AuditService;
  metrics: Metrics;
}

export function createApp(d: AppDeps): Express {
  const app = express();

  app.disable("x-powered-by");

  // Trust only the configured number of reverse-proxy hops.
  // Never use `true`, which can allow clients to spoof forwarded IP addresses.
  app.set("trust proxy", d.env.TRUST_PROXY_HOPS);

  // Request context and security middleware.
  app.use(requestContext(d.logger, d.metrics));
  app.use(helmet());

  app.use(
    cors({
      origin: d.env.CORS_ORIGINS,
      credentials: true,
      methods: ["GET", "POST", "PATCH", "DELETE"],
      allowedHeaders: ["Content-Type", "Authorization"],
      maxAge: 600,
    }),
  );

  // Request parsing.
  app.use(express.json({ limit: "257kb" }));
  app.use(cookieParser());

  // ── Health ────────────────────────────────────────────────

  const healthService = createHealthService([
    {
      name: "postgres",
      check: () => d.prisma.$queryRaw`SELECT 1`.then(() => undefined),
    },
    {
      name: "redis",
      check: () => d.redis.ping().then(() => undefined),
    },
  ]);

  const healthController = createHealthController(healthService);

  app.use(createHealthRouter(healthController));

  // ── Shared middleware ─────────────────────────────────────

  const limit = createRateLimiter(d.redis, d.logger);

  const authenticate = authenticateUser(d.accessTokens);

  const requireOwner = requireProjectOwner(d.projects);

  // ── Auth ──────────────────────────────────────────────────

  const authController = createAuthController({
    service: d.auth,
    cookieSecure: d.env.NODE_ENV === "production",
  });

  const authLimits = {
    register: limit(AUTH_RATE_LIMITS.register),
    login: limit(AUTH_RATE_LIMITS.login),
    refresh: limit(AUTH_RATE_LIMITS.refresh),
  };

  app.use(
    "/v1/auth",
    createAuthRouter({
      controller: authController,
      authenticate,
      limits: authLimits,
    }),
  );

  // ── Projects ──────────────────────────────────────────────

  const projectsController = createProjectsController(d.projects);

  app.use(
    "/v1/projects",
    createProjectsRouter({
      controller: projectsController,
      authenticate,
      requireOwner,
    }),
  );

  // ── API Keys ──────────────────────────────────────────────

  const apiKeysController = createApiKeysController(d.apiKeys);

  app.use(
    "/v1/projects/:projectId/api-keys",
    createApiKeysRouter(apiKeysController, [authenticate, requireOwner]),
  );

  const endpointsController = createEndpointsController(d.endpoints);
  app.use(
    "/v1/projects/:projectId/endpoints",
    createEndpointsRouter(endpointsController, [authenticate, requireOwner]),
  );

  // ── Events ───────────────────────────────────────────────

  const apiKeyAuth = authenticateApiKey(d.apiKeys);

  const eventsController = createEventsController(d.events);
  app.use(
    "/v1/projects/:projectId/events",
    createEventsRouter(eventsController, {
      user: [authenticate, requireOwner],
      ingest: [apiKeyAuth, requireApiKeyForProject(), requireScope("events:write")],
    }),
  );

  app.use("/v1/projects/:projectId", createReplayRouter(d.replay, [authenticate, requireOwner]));

  app.use(
    "/v1/projects/:projectId",
    createDeliveriesRouter(d.deliveries, [authenticate, requireOwner]),
  );

  app.use("/v1/projects/:projectId", createAuditRouter(d.audit, [authenticate, requireOwner]));

  app.get("/metrics", async (_req, res) => {
    res.setHeader("content-type", d.metrics.registry.contentType);
    res.end(await d.metrics.registry.metrics());
  });

  const webDist =
    process.env.WEB_DIST_DIR ??
    path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../web/dist");

  app.use(express.static(webDist, { index: false, maxAge: "1h" }));
  app.get(/^\/(?!v1\/|metrics|livez|readyz).*/, (_req, res) => {
    res.sendFile(path.join(webDist, "index.html"));
  });

  // ── 404 + Error handler ───────────────────────────────────

  app.use((_req, _res, next) => {
    next(new AppError(404, "not_found", "Route not found"));
  });

  // Must be registered last.
  app.use(createErrorHandler(d.logger));

  return app;
}
