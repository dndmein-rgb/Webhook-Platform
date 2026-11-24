import { Router, type RequestHandler } from "express";
import { parse, requireProject } from "../../lib/request.js";
import { deliveryParams, listDeliveriesQuery } from "./deliveries.schemas.js";
import type { DeliveriesService } from "./deliveries.service.js";

export function createDeliveriesRouter(
  service: DeliveriesService,
  guards: RequestHandler[],
): Router {
  const router = Router({ mergeParams: true });
  router.use(...guards, (_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  router.get("/deliveries", async (req, res) => {
    const q = parse(listDeliveriesQuery, req.query);
    const result = await service.list(
      requireProject(req).id,
      {
        ...(q.status && { status: q.status }),
        ...(q.endpointId && { endpointId: q.endpointId }),
        ...(q.eventId && { eventId: q.eventId }),
        ...(q.from && { from: new Date(q.from) }),
        ...(q.to && { to: new Date(q.to) }),
      },
      q.cursor,
      q.limit,
    );
    res.json(result);
  });

  router.get("/deliveries/:deliveryId/attempts", async (req, res) => {
    const { deliveryId } = parse(deliveryParams, req.params);
    const attempts = await service.attempts(requireProject(req).id, deliveryId);
    res.json({ data: attempts });
  });

  return router;
}
