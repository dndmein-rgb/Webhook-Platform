import { Router, type RequestHandler } from "express";
import { z } from "zod";
import { clientIp, parse, requireProject, requireUserId, userAgentOf } from "../../lib/request.js";
import type { ReplayService } from "./replay.service.js";

const deliveryParams = z.object({ deliveryId: z.string().min(1).max(64) });
const eventParams = z.object({ eventId: z.string().min(1).max(64) });
const endpointParams = z.object({ endpointId: z.string().min(1).max(64) });
const rangeBody = z.object({ from: z.iso.datetime(), to: z.iso.datetime() });
const replayDeadBody = z
  .object({
    dryRun: z.boolean().default(false),
    limit: z.number().int().min(1).max(500).default(500),
  })
  .strict();

const noStore: RequestHandler = (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
};

export function createReplayRouter(service: ReplayService, guards: RequestHandler[]): Router {
  const router = Router({ mergeParams: true });

  router.post("/deliveries/:deliveryId/replay", ...guards, noStore, async (req, res) => {
    const { deliveryId } = parse(deliveryParams, req.params);
    const result = await service.replayDelivery(
      requireProject(req).id,
      deliveryId,
      requireUserId(req),
      {
        ip: clientIp(req),
        userAgent: userAgentOf(req),
      },
    );
    res.status(202).json(result);
  });

  router.post("/events/:eventId/replay", ...guards, noStore, async (req, res) => {
    const { eventId } = parse(eventParams, req.params);
    const result = await service.replayEvent(requireProject(req).id, eventId, requireUserId(req), {
      ip: clientIp(req),
      userAgent: userAgentOf(req),
    });
    res.status(202).json(result);
  });

  /** Bulk replay of dead deliveries for one endpoint. dryRun returns the preview only. */
  router.post("/endpoints/:endpointId/replay-dead", ...guards, noStore, async (req, res) => {
    const { endpointId } = parse(endpointParams, req.params);
    const body = parse(replayDeadBody, req.body ?? {});
    const result = await service.replayDeadForEndpoint(
      requireProject(req).id,
      endpointId,
      body,
      requireUserId(req),
      { ip: clientIp(req), userAgent: userAgentOf(req) },
    );
    res.status(body.dryRun ? 200 : 202).json(result);
  });

  router.post("/endpoints/:endpointId/replay", ...guards, noStore, async (req, res) => {
    const { endpointId } = parse(endpointParams, req.params);
    const q = parse(rangeBody, req.body);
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
