import { Prisma, type DbClient } from "@whk/db";

export interface AuditEntry {
  actorType: "user" | "api_key" | "system";
  actorId?: string | undefined;
  projectId?: string | undefined;
  action: string;
  resource?: string | undefined;
  resourceId?: string | undefined;
  meta?: Prisma.InputJsonObject | undefined;
  ip?: string | undefined;
  userAgent?: string | undefined;
}

export interface AuditCursor {
  createdAt: Date;
  id: string;
}

export class AuditRepository {
  constructor(private readonly db: DbClient) {}

  async insert(e: AuditEntry): Promise<void> {
    await this.db.auditLog.create({
      data: {
        actorType: e.actorType,
        actorId: e.actorId ?? null,
        projectId: e.projectId ?? null,
        action: e.action,
        resource: e.resource ?? null,
        resourceId: e.resourceId ?? null,
        meta: e.meta ?? Prisma.DbNull,
        ip: e.ip ?? null,
        userAgent: e.userAgent ?? null,
      },
    });
  }

  /** Newest first, keyset-paginated on (createdAt, id). */
  listByProject(projectId: string, limit: number, cursor: AuditCursor | null) {
    return this.db.auditLog.findMany({
      where: {
        projectId,
        ...(cursor
          ? {
              OR: [
                { createdAt: { lt: cursor.createdAt } },
                { createdAt: cursor.createdAt, id: { lt: cursor.id } },
              ],
            }
          : {}),
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit,
    });
  }
}
