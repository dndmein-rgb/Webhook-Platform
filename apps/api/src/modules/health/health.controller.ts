// modules/health/health.controller.ts
import type { Request, Response } from "express";
import type { createHealthService } from "./health.service.js";

type HealthService = ReturnType<typeof createHealthService>;

export function createHealthController(service: HealthService) {
  return {
    live: (_req: Request, res: Response) => {
      res.json(service.live());
    },

    ready: async (_req: Request, res: Response) => {
      const result = await service.ready();
      res.status(result.ok ? 200 : 503).json(result.checks);
    },
  };
}

export type HealthController = ReturnType<typeof createHealthController>;
