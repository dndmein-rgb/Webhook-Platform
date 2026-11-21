import { Router } from "express";
import type { HealthController } from "./health.controller.js";

export function createHealthRouter(controller: HealthController): Router {
  const router = Router();

  router.get("/livez", controller.live);
  router.get("/readyz", controller.ready);

  return router;
}
