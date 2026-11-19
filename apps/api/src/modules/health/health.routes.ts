import { Router } from "express";
import type { HealthService } from "./health.service";

export function createHealthRouter(service: HealthService): Router {
  const router = Router();

  router.get("/livez", (_req, res) => {
    res.status(200).json(service.live());
  });

  router.get("/readyz", async (_req, res) => {
    const result = await service.ready();
    res.status(result.ok ? 200 : 503).json(result);
  });

  return router;
}
