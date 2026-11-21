import type { Request } from "express";
import type { ZodType } from "zod";
import { AppError } from "./errors.js";

export function clientIp(req: Request): string {
  return req.ip ?? "unknown";
}

export function userAgentOf(req: Request): string | undefined {
  return req.get("user-agent")?.slice(0, 512);
}

export function bearerToken(req: Request): string | undefined {
  const [scheme, token, extra] = req.get("authorization")?.split(" ") ?? [];
  if (scheme?.toLowerCase() !== "bearer" || !token || extra !== undefined) return undefined;
  return token;
}

export function requireUserId(req: Request): string {
  if (!req.auth) throw new AppError(401, "unauthorized", "Authentication required");
  return req.auth.userId;
}

export function requireProject(req: Request): { id: string; name: string } {
  if (!req.project) throw new AppError(500, "internal", "Project context missing");
  return req.project;
}

export function requireApiKey(req: Request): NonNullable<Request["apiKey"]> {
  if (!req.apiKey) throw new AppError(401, "unauthorized", "Authentication required");
  return req.apiKey;
}

export function parse<T>(schema: ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    const msg = result.error.issues
      .map((i) => `${i.path.join(".") || "body"}: ${i.message}`)
      .join("; ");
    throw new AppError(400, "validation_error", msg);
  }
  return result.data;
}
