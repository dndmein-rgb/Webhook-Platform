import type { DbClient, Project } from "@whk/db";

// Every method takes ownerId: tenancy is in the signature, not in the caller's memory.
export class ProjectsRepository {
  constructor(private readonly db: DbClient) {}

  create(ownerId: string, name: string): Promise<Project> {
    return this.db.project.create({ data: { ownerId, name } });
  }

  listByOwner(ownerId: string, limit: number): Promise<Project[]> {
    return this.db.project.findMany({
      where: { ownerId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit,
    });
  }

  findOwned(id: string, ownerId: string): Promise<Project | null> {
    return this.db.project.findFirst({ where: { id, ownerId } });
  }

  async rename(id: string, ownerId: string, name: string): Promise<Project | null> {
    const rows = await this.db.project.updateManyAndReturn({
      where: { id, ownerId },
      data: { name },
    });
    return rows[0] ?? null;
  }

  async delete(id: string, ownerId: string): Promise<boolean> {
    const { count } = await this.db.project.deleteMany({ where: { id, ownerId } });
    return count === 1;
  }
}
