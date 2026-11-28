import { z } from "zod";

const EVENT_TYPE = /^[a-z0-9_-]+(\.[a-z0-9_-]+)*$/; // concrete types only, no wildcards

export const createEventBodySchema = z
  .object({
    type: z.string().min(1).max(100).regex(EVENT_TYPE, "invalid event type"),
    payload: z.unknown().refine((v) => v !== undefined, "payload is required"),
  })
  .strict();

export const idempotencyHeaderSchema = z.string().trim().min(1).max(255);

export const eventParamsSchema = z.object({ eventId: z.string().min(1).max(64) });

export const listEventsQuery = z.object({
  cursor: z.string().max(512).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  /** Prefix match: "order." returns order.created, order.paid, and so on. */
  type: z.string().trim().min(1).max(100).optional(),
  from: z.iso.datetime().optional(),
  to: z.iso.datetime().optional(),
});
