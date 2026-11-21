import type { RequestHandler } from "express";
import { AppError } from "../lib/errors.js";
import { bearerToken } from "../lib/request.js";
import type { AccessTokenService } from "../modules/auth/tokens.js";

export function authenticateUser(tokens: AccessTokenService): RequestHandler {
  return async (req, _res, next) => {
    const token = bearerToken(req);
    if (!token) throw new AppError(401, "unauthorized", "Authentication required");
    try {
      req.auth = await tokens.verify(token);
    } catch {
      throw new AppError(401, "unauthorized", "Invalid or expired token"); // never leak why
    }
    next();
  };
}
