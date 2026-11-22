import type { RequestHandler } from "express";
import { z } from "zod";
import { AppError } from "../lib/errors.js";
import { parse, requireApiKey, requireUserId } from "../lib/request.js";
import type { ApiKeyScope } from "../modules/api-keys/api-keys.schemas.js";
import type { ProjectsService } from "../modules/projects/projects.service.js";

const paramsSchema = z.object({ projectId: z.string().min(1).max(64) });

export function requireScope(scope: ApiKeyScope): RequestHandler {
  return (req, _res, next) => {
    if (!requireApiKey(req).scopes.includes(scope)) {
      throw new AppError(403, "insufficient_scope", `Missing scope: ${scope}`);
    }
    next();
  };
}

/** 404 for both "doesn't exist" and "not yours". */
export function requireProjectOwner(projects: ProjectsService): RequestHandler {
  return async (req, _res, next) => {
    const { projectId } = parse(paramsSchema, req.params);
    const project = await projects.getOwned(projectId, requireUserId(req));
    req.project = { id: project.id, name: project.name };
    next();
  };
}

const apiKeyProjectParams = z.object({ projectId: z.string().min(1).max(64) });

/** An API key may only act inside the project it was issued for. 404 on mismatch, same as tenancy elsewhere. */
export function requireApiKeyForProject(): RequestHandler {
  return (req, _res, next) => {
    const { projectId } = parse(apiKeyProjectParams, req.params);
    if (requireApiKey(req).projectId !== projectId) {
      throw new AppError(404, "project_not_found", "Project not found");
    }
    next();
  };
}
