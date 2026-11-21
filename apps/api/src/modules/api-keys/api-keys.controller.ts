// modules/api-keys/api-keys.controller.ts
import type { Request, Response } from "express";
import type { ApiKey } from "@whk/db";
import { clientIp, parse, requireProject, requireUserId, userAgentOf } from "../../lib/request.js";
import { apiKeyParamsSchema, createApiKeyBodySchema } from "./api-keys.schemas.js";
import type { ApiKeysService } from "./api-keys.service.js";

const dto = (k: ApiKey) => ({
  id: k.id,
  name: k.name,
  prefix: k.prefix,
  scopes: k.scopes,
  lastUsedAt: k.lastUsedAt,
  expiresAt: k.expiresAt,
  revokedAt: k.revokedAt,
  createdAt: k.createdAt,
});

const meta = (req: Request) => ({
  ip: clientIp(req),
  userAgent: userAgentOf(req),
});

export function createApiKeysController(service: ApiKeysService) {
  return {
    create: async (req: Request, res: Response) => {
      const body = parse(createApiKeyBodySchema, req.body);
      const { key, fullKey } = await service.create(
        requireProject(req).id,
        requireUserId(req),
        {
          name: body.name,
          scopes: body.scopes,
          expiresAt: body.expiresAt ?? null,
        },
        meta(req),
      );
      res.status(201).json({ ...dto(key), key: fullKey });
    },

    list: async (req: Request, res: Response) => {
      const keys = await service.list(requireProject(req).id);
      res.json({ data: keys.map(dto) });
    },

    revoke: async (req: Request, res: Response) => {
      const { keyId } = parse(apiKeyParamsSchema, req.params);
      await service.revoke(requireProject(req).id, keyId, requireUserId(req), meta(req));
      res.status(204).end();
    },
  };
}

export type ApiKeysController = ReturnType<typeof createApiKeysController>;
