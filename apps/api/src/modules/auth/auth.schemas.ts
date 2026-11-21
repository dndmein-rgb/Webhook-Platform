import { z } from "zod";

const email = z.string().trim().toLowerCase().pipe(z.email().max(254));

export const registerBodySchema = z.object({ email, password: z.string().min(10).max(128) });
export const loginBodySchema = z.object({ email, password: z.string().min(1).max(128) });

export type RegisterBody = z.infer<typeof registerBodySchema>;
export type LoginBody = z.infer<typeof loginBodySchema>;
