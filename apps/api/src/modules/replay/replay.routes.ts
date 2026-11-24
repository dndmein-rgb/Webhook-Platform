import { Router, type RequestHandler } from "express";
import { z } from "zod";
import { clientIp, parse, requireProject, requireUserId, userAgentOf } from "../../lib/request.js";
import type { ReplayService } from "./replay.service.js";

const deliveryParams = z.object({ deliveryId: z.string().min(1).max(64) });
const eventParams = z.object({ eventId: z.string().min(1).max(64) });

export function createReplayRouter(service: ReplayService, guards: RequestHandler[]): Router {
  const router = Router({ mergeParams: true });
  router.use(...guards, (_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  router.post("/deliveries/:deliveryId/replay", async (req, res) => {
    const { deliveryId } = parse(deliveryParams, req.params);
    const result = await service.replayDelivery(
      requireProject(req).id,
      deliveryId,
      requireUserId(req),
      { ip: clientIp(req), userAgent: userAgentOf(req) },
    );
    res.status(202).json(result);
  });

  router.post("/events/:eventId/replay", async (req, res) => {
    const { eventId } = parse(eventParams, req.params);
    const result = await service.replayEvent(requireProject(req).id, eventId, requireUserId(req), {
      ip: clientIp(req),
      userAgent: userAgentOf(req),
    });
    res.status(202).json(result);
  });

  router.post("/endpoints/:endpointId/replay", async (req, res) => {
    const { endpointId } = parse(z.object({ endpointId: z.string().min(1).max(64) }), req.params);
    const q = parse(z.object({ from: z.iso.datetime(), to: z.iso.datetime() }), req.body);
    const result = await service.replayRange(
      requireProject(req).id,
      endpointId,
      new Date(q.from),
      new Date(q.to),
      requireUserId(req),
      { ip: clientIp(req), userAgent: userAgentOf(req) },
    );
    res.status(202).json(result);
  });

  return router;
}
