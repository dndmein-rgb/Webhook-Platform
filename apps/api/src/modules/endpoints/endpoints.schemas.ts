import { z } from "zod";

// "*" for everything, or dotted lowercase segments, optionally ending in ".*".
const EVENT_TYPE = /^(\*|[a-z0-9_-]+(\.[a-z0-9_-]+)*(\.\*)?)$/;

const eventTypes = z
  .array(z.string().min(1).max(100).regex(EVENT_TYPE, "invalid event type"))
  .min(1)
  .max(50);

export const createEndpointBodySchema = z
  .object({
    url: z.string().trim().min(1).max(2048),
    eventTypes: eventTypes.default(["*"]),
    timeoutMs: z.number().int().min(1_000).max(30_000).default(10_000),
    rateLimitPerMin: z.number().int().min(1).max(100_000).nullish(),
  })
  .strict();

export const updateEndpointBodySchema = z
  .object({
    url: z.string().trim().min(1).max(2048).optional(),
    eventTypes: eventTypes.optional(),
    timeoutMs: z.number().int().min(1_000).max(30_000).optional(),
    rateLimitPerMin: z.number().int().min(1).max(100_000).nullable().optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, "no fields to update");

export const endpointParamsSchema = z.object({ endpointId: z.string().min(1).max(64) });

export type CreateEndpointBody = z.infer<typeof createEndpointBodySchema>;
export type UpdateEndpointBody = z.infer<typeof updateEndpointBodySchema>;
