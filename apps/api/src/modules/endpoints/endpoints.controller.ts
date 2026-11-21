import type { Request, Response } from "express";
import type { Endpoint } from "@whk/db";
import { clientIp, parse, requireProject, requireUserId, userAgentOf } from "../../lib/request.js";
import {
  createEndpointBodySchema,
  endpointParamsSchema,
  updateEndpointBodySchema,
} from "./endpoints.schemas.js";
import type { EndpointsService } from "./endpoints.service.js";

// Never includes secrets. Secrets are returned only by create and rotate.
const dto = (e: Endpoint) => ({
  id: e.id,
  url: e.url,
  status: e.status,
  eventTypes: e.eventTypes,
  timeoutMs: e.timeoutMs,
  rateLimitPerMin: e.rateLimitPerMin,
  createdAt: e.createdAt,
  updatedAt: e.updatedAt,
});

const meta = (req: Request) => ({ ip: clientIp(req), userAgent: userAgentOf(req) });

export function createEndpointsController(service: EndpointsService) {
  return {
    create: async (req: Request, res: Response) => {
      const body = parse(createEndpointBodySchema, req.body);
      const result = await service.create(
        requireProject(req).id,
        requireUserId(req),
        body,
        meta(req),
      );
      res.status(201).json({ ...dto(result.endpoint), signingSecret: result.signingSecret });
    },

    list: async (req: Request, res: Response) => {
      const endpoints = await service.list(requireProject(req).id);
      res.json({ data: endpoints.map(dto) });
    },

    get: async (req: Request, res: Response) => {
      const { endpointId } = parse(endpointParamsSchema, req.params);
      const endpoint = await service.get(requireProject(req).id, endpointId);
      res.json(dto(endpoint));
    },

    update: async (req: Request, res: Response) => {
      const { endpointId } = parse(endpointParamsSchema, req.params);
      const body = parse(updateEndpointBodySchema, req.body);
      const endpoint = await service.update(
        requireProject(req).id,
        endpointId,
        requireUserId(req),
        body,
        meta(req),
      );
      res.json(dto(endpoint));
    },

    pause: async (req: Request, res: Response) => {
      const { endpointId } = parse(endpointParamsSchema, req.params);
      const endpoint = await service.pause(
        requireProject(req).id,
        endpointId,
        requireUserId(req),
        meta(req),
      );
      res.json(dto(endpoint));
    },

    resume: async (req: Request, res: Response) => {
      const { endpointId } = parse(endpointParamsSchema, req.params);
      const endpoint = await service.resume(
        requireProject(req).id,
        endpointId,
        requireUserId(req),
        meta(req),
      );
      res.json(dto(endpoint));
    },

    remove: async (req: Request, res: Response) => {
      const { endpointId } = parse(endpointParamsSchema, req.params);
      await service.delete(requireProject(req).id, endpointId, requireUserId(req), meta(req));
      res.status(204).end();
    },

    rotateSecret: async (req: Request, res: Response) => {
      const { endpointId } = parse(endpointParamsSchema, req.params);
      const rotated = await service.rotateSecret(
        requireProject(req).id,
        endpointId,
        requireUserId(req),
        meta(req),
      );
      res.json({
        secretVersion: rotated.secretVersion,
        signingSecret: rotated.signingSecret,
        previousSecretExpiresAt: rotated.previousSecretExpiresAt,
      });
    },
  };
}

export type EndpointsController = ReturnType<typeof createEndpointsController>;
