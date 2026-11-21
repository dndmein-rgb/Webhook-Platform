import { z } from "zod";

export const projectBodySchema = z.object({ name: z.string().trim().min(1).max(100) });
export const projectIdParamsSchema = z.object({ projectId: z.string().min(1).max(64) });
