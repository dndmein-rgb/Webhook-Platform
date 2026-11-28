import { Router, type RequestHandler } from "express";
import { z } from "zod";
import { parse, requireProject } from "../../lib/request.js";
import { deliveryParams, listDeliveriesQuery } from "./deliveries.schemas.js";
import type { DeliveriesService } from "./deliveries.service.js";

const eventParams = z.object({ eventId: z.string().min(1).max(64) });

const noStore: RequestHandler = (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
};

/** Guards are per route so they never intercept API-key ingest under /v1/projects/:id/events. */
export function createDeliveriesRouter(
  service: DeliveriesService,
  guards: RequestHandler[],
): Router {
  const router = Router({ mergeParams: true });

  router.get("/deliveries", ...guards, noStore, async (req, res) => {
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

  router.get("/deliveries/:deliveryId/attempts", ...guards, noStore, async (req, res) => {
    const { deliveryId } = parse(deliveryParams, req.params);
    const attempts = await service.attempts(requireProject(req).id, deliveryId);
    res.json({ data: attempts });
  });

  /** All deliveries created by one event. Used by the event detail page and the test panel. */
  router.get("/events/:eventId/deliveries", ...guards, noStore, async (req, res) => {
    const { eventId } = parse(eventParams, req.params);
    const page = await service.list(requireProject(req).id, { eventId }, undefined, 100);
    res.json(page);
  });

  return router;
}
