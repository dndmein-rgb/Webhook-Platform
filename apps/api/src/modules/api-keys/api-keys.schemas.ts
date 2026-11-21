import { z } from "zod";

export const API_KEY_SCOPES = ["events:write", "endpoints:write"] as const;
export type ApiKeyScope = (typeof API_KEY_SCOPES)[number];

export const createApiKeyBodySchema = z.object({
  name: z.string().trim().min(1).max(100),
  scopes: z
    .array(z.enum(API_KEY_SCOPES))
    .min(1)
    .transform((s) => [...new Set(s)]),
  expiresAt: z.iso
    .datetime()
    .transform((s) => new Date(s))
    .refine((d) => d.getTime() > Date.now(), "must be in the future")
    .nullish(),
});

export const apiKeyParamsSchema = z.object({ keyId: z.string().min(1).max(64) });
