import { Router, type RequestHandler } from "express";
import { z } from "zod";
import { parse, requireProject } from "../../lib/request.js";
import type { AuditService } from "./audit.service.js";

const auditQuery = z.object({
  cursor: z.string().max(512).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export function createAuditRouter(audit: AuditService, guards: RequestHandler[]): Router {
  const router = Router({ mergeParams: true });

  router.get(
    "/audit-logs",
    ...guards,
    (_req, _res, next) => {
      next();
    },
    async (req, res) => {
      res.set("Cache-Control", "no-store");
      const q = parse(auditQuery, req.query);
      res.json(await audit.listForProject(requireProject(req).id, q.cursor, q.limit));
    },
  );

  return router;
}
