import express, { type Express } from "express";
import type { Logger } from "@whk/observability";
import { createErrorHandler, notFoundHandler } from "./middleware/error-handler";
import { requestContext } from "./middleware/request-context";
import { createHealthRouter } from "./modules/health/health.routes";
import { createHealthService, type ReadinessCheck } from "./modules/health/health.service";

export interface AppDeps {
  logger: Logger;
  readinessChecks?: readonly ReadinessCheck[];
}

export function createApp(deps: AppDeps): Express {
  const app = express();
  app.disable("x-powered-by");

  app.use(requestContext(deps.logger));
  app.use(createHealthRouter(createHealthService(deps.readinessChecks ?? [])));

  app.use(notFoundHandler);
  app.use(createErrorHandler(deps.logger));

  return app;
}
