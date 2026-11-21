import type { Project } from "@whk/db";
import { AppError } from "../../lib/errors.js";
import type { AuditService } from "../audit/audit.service.js";
import type { RequestMeta } from "../auth/auth.service.js";
import type { ProjectsRepository } from "./projects.repository.js";

const notFound = () => new AppError(404, "project_not_found", "Project not found");

export class ProjectsService {
  constructor(
    private readonly repo: ProjectsRepository,
    private readonly audit: AuditService,
  ) {}

  async create(ownerId: string, name: string, meta: RequestMeta): Promise<Project> {
    const project = await this.repo.create(ownerId, name);
    await this.audit.record({
      actorType: "user",
      actorId: ownerId,
      projectId: project.id,
      action: "project.create",
      resource: "project",
      resourceId: project.id,
      ...meta,
    });
    return project;
  }

  list(ownerId: string): Promise<Project[]> {
    return this.repo.listByOwner(ownerId, 100); // cursor pagination arrives in Phase 7
  }

  async getOwned(id: string, ownerId: string): Promise<Project> {
    const project = await this.repo.findOwned(id, ownerId);
    if (!project) throw notFound();
    return project;
  }

  async rename(id: string, ownerId: string, name: string, meta: RequestMeta): Promise<Project> {
    const project = await this.repo.rename(id, ownerId, name);
    if (!project) throw notFound();
    await this.audit.record({
      actorType: "user",
      actorId: ownerId,
      projectId: id,
      action: "project.rename",
      resource: "project",
      resourceId: id,
      ...meta,
    });
    return project;
  }

  async delete(id: string, ownerId: string, meta: RequestMeta): Promise<void> {
    if (!(await this.repo.delete(id, ownerId))) throw notFound();
    await this.audit.record({
      actorType: "user",
      actorId: ownerId,
      projectId: id,
      action: "project.delete",
      resource: "project",
      resourceId: id,
      ...meta,
    });
  }
}
