import { isUniqueViolation, type ApiKey, type DbClient } from "@whk/db";

export class ApiKeysRepository {
  constructor(private readonly db: DbClient) {}

  /** null = prefix collision (8 hex chars = 32 bits), caller regenerates. */
  async create(data: {
    projectId: string;
    name: string;
    prefix: string;
    secretHash: string;
    scopes: string[];
    expiresAt: Date | null;
  }): Promise<ApiKey | null> {
    try {
      return await this.db.apiKey.create({ data });
    } catch (err) {
      if (isUniqueViolation(err)) return null;
      throw err;
    }
  }

  listByProject(projectId: string): Promise<ApiKey[]> {
    return this.db.apiKey.findMany({ where: { projectId }, orderBy: { createdAt: "desc" } });
  }

  /** The only non-tenant-scoped lookup: it is the authentication entry point. */
  findByPrefix(prefix: string): Promise<ApiKey | null> {
    return this.db.apiKey.findUnique({ where: { prefix } });
  }

  async revoke(projectId: string, id: string): Promise<ApiKey | null> {
    const rows = await this.db.apiKey.updateManyAndReturn({
      where: { id, projectId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return rows[0] ?? null;
  }

  async touchLastUsed(id: string): Promise<void> {
    await this.db.apiKey.update({ where: { id }, data: { lastUsedAt: new Date() } });
  }
}
