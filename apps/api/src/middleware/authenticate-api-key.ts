import type { RequestHandler } from "express";
import { AppError } from "../lib/errors.js";
import { bearerToken } from "../lib/request.js";
import type { ApiKeysService } from "../modules/api-keys/api-keys.service.js";

export function authenticateApiKey(service: ApiKeysService): RequestHandler {
  return async (req, _res, next) => {
    const token = bearerToken(req);
    if (!token) throw new AppError(401, "invalid_api_key", "Invalid API key");
    req.apiKey = await service.authenticate(token);
    next();
  };
}
