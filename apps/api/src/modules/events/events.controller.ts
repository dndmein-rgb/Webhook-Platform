import type { Request, Response } from "express";
import type { Event } from "@whk/db";
import { AppError } from "../../lib/errors.js";
import { parse, requireApiKey, requireProject, requireUserId } from "../../lib/request.js";
import {
  createEventBodySchema,
  eventParamsSchema,
  idempotencyHeaderSchema,
  listEventsQuery,
} from "./events.schemas.js";
import type { EventsService } from "./events.service.js";

const dto = (e: Event) => ({
  id: e.id,
  type: e.type,
  payload: e.payload,
  createdAt: e.createdAt,
});

export function createEventsController(service: EventsService) {
  return {
    ingest: async (req: Request, res: Response) => {
      const rawKey = req.get("idempotency-key");
      if (rawKey === undefined) {
        throw new AppError(400, "missing_idempotency_key", "Idempotency-Key header is required");
      }
      const key = parse(idempotencyHeaderSchema, rawKey);
      const body = parse(createEventBodySchema, req.body);
      const apiKey = requireApiKey(req);

      const result = await service.ingest(apiKey.projectId, apiKey.id, body, key);
      res
        .status(result.replayed ? 200 : 202)
        .set("Idempotent-Replayed", String(result.replayed))
        .json(dto(result.event));
    },

    sendTest: async (req: Request, res: Response) => {
      const result = await service.sendTest(requireProject(req).id, requireUserId(req));
      res.status(202).json(dto(result.event));
    },

    list: async (req: Request, res: Response) => {
      const q = parse(listEventsQuery, req.query);
      const page = await service.list(requireProject(req).id, {
        cursor: q.cursor,
        limit: q.limit,
        type: q.type,
        from: q.from ? new Date(q.from) : undefined,
        to: q.to ? new Date(q.to) : undefined,
      });
      res.json({ data: page.data.map(dto), nextCursor: page.nextCursor });
    },

    get: async (req: Request, res: Response) => {
      const { eventId } = parse(eventParamsSchema, req.params);
      const event = await service.get(requireProject(req).id, eventId);
      res.json(dto(event));
    },

    remove: async (req: Request, res: Response) => {
      const { eventId } = parse(eventParamsSchema, req.params);
      await service.delete(requireProject(req).id, eventId, requireUserId(req));
      res.status(204).end();
    },
  };
}

export type EventsController = ReturnType<typeof createEventsController>;
