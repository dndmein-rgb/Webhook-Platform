import { z } from "zod";

/**
 * Job data is a pointer, never the payload. Postgres is the source of truth;
 * BullMQ only carries the delivery id so a stale job cannot send stale data.
 */
export const deliveryJobSchema = z.object({
  deliveryId: z.string().min(1).max(64),
});

export type DeliveryJobData = z.infer<typeof deliveryJobSchema>;
