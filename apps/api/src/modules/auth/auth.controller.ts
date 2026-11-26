import type { Request, Response } from "express";
import { z } from "zod";
import { AppError } from "../../lib/errors.js";
import { clientIp, parse, requireUserId, userAgentOf } from "../../lib/request.js";
import { loginBodySchema, registerBodySchema } from "./auth.schemas.js";
import type { AuthService, RequestMeta } from "./auth.service.js";
import { REFRESH_TTL_DAYS } from "./tokens.js";

const COOKIE = "whk_refresh";
const cookieSchema = z.object({ whk_refresh: z.string().min(1).optional() });

export interface AuthControllerOptions {
  service: AuthService;
  cookieSecure: boolean;
}

export function createAuthController(o: AuthControllerOptions) {
  const base = {
    httpOnly: true,
    secure: o.cookieSecure,
    sameSite: "strict" as const,
    path: "/v1/auth",
  };

  const meta = (req: Request): RequestMeta => ({
    ip: clientIp(req),
    userAgent: userAgentOf(req),
  });

  const readCookie = (req: Request): string | undefined =>
    cookieSchema.safeParse(req.cookies).data?.whk_refresh;

  return {
    register: async (req: Request, res: Response) => {
      const body = parse(registerBodySchema, req.body);
      const result = await o.service.register(body, meta(req));
      res.status(201).json(result);
    },

    login: async (req: Request, res: Response) => {
      const body = parse(loginBodySchema, req.body);
      const r = await o.service.login(body, meta(req));
      res.cookie(COOKIE, r.refreshToken, {
        ...base,
        maxAge: REFRESH_TTL_DAYS * 86_400_000,
      });
      res.json({ accessToken: r.accessToken, user: r.user });
    },
    me: async (req: Request, res: Response) => {
      const user = await o.service.me(requireUserId(req));
      res.json(user);
    },
    refresh: async (req: Request, res: Response) => {
      const raw = readCookie(req);
      if (!raw) {
        throw new AppError(401, "invalid_refresh", "Invalid or expired refresh token");
      }
      const r = await o.service.refresh(raw, meta(req));
      res.cookie(COOKIE, r.refreshToken, {
        ...base,
        maxAge: REFRESH_TTL_DAYS * 86_400_000,
      });
      res.json({ accessToken: r.accessToken });
    },

    logout: async (req: Request, res: Response) => {
      const raw = readCookie(req);
      if (raw) await o.service.logout(raw);
      res.clearCookie(COOKIE, base);
      res.status(204).end();
    },

    logoutAll: async (req: Request, res: Response) => {
      await o.service.logoutAll(requireUserId(req), meta(req));
      res.clearCookie(COOKIE, base);
      res.status(204).end();
    },
  };
}

export type AuthController = ReturnType<typeof createAuthController>;
