import type { Request, Response } from "express";
import type { Project } from "@whk/db";
import { clientIp, parse, requireProject, requireUserId, userAgentOf } from "../../lib/request.js";
import { projectBodySchema } from "./projects.schemas.js";
import type { ProjectsService } from "./projects.service.js";

const dto = (p: Project) => ({
  id: p.id,
  name: p.name,
  createdAt: p.createdAt,
  updatedAt: p.updatedAt,
});

const meta = (req: Request) => ({
  ip: clientIp(req),
  userAgent: userAgentOf(req),
});

export function createProjectsController(service: ProjectsService) {
  return {
    create: async (req: Request, res: Response) => {
      const { name } = parse(projectBodySchema, req.body);
      const project = await service.create(requireUserId(req), name, meta(req));
      res.status(201).json(dto(project));
    },

    list: async (req: Request, res: Response) => {
      const projects = await service.list(requireUserId(req));
      res.json({ data: projects.map(dto) });
    },

    get: (req: Request, res: Response) => {
      res.json(requireProject(req));
    },

    rename: async (req: Request, res: Response) => {
      const { name } = parse(projectBodySchema, req.body);
      const project = await service.rename(
        requireProject(req).id,
        requireUserId(req),
        name,
        meta(req),
      );
      res.json(dto(project));
    },

    remove: async (req: Request, res: Response) => {
      await service.delete(requireProject(req).id, requireUserId(req), meta(req));
      res.status(204).end();
    },
  };
}

export type ProjectsController = ReturnType<typeof createProjectsController>;
