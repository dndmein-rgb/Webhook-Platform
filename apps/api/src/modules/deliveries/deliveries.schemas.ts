import { z } from "zod";

export const listDeliveriesQuery = z.object({
  status: z.enum(["pending", "in_flight", "succeeded", "dead"]).optional(),
  endpointId: z.string().min(1).max(64).optional(),
  eventId: z.string().min(1).max(64).optional(),
  from: z.iso.datetime().optional(),
  to: z.iso.datetime().optional(),
  cursor: z.string().max(512).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const deliveryParams = z.object({ deliveryId: z.string().min(1).max(64) });
