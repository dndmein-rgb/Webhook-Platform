import { z } from "zod";

export const deliveryJobSchema = z.object({
  deliveryId: z.string().min(1).max(64),
  trace: z.record(z.string(), z.string()).optional(),
});

export type DeliveryJobData = z.infer<typeof deliveryJobSchema>;
