import type { DbClient, Prisma } from "@whk/db";

export interface SystemAuditEntry {
  action: string;
  resource?: string;
  resourceId?: string;
  projectId?: string;
  meta?: Prisma.InputJsonObject;
}

export interface AuditWriter {
  record(entry: SystemAuditEntry): Promise<void>;
}

/** Writes system-actor rows into audit_logs. Used by breaker transitions and tick. */
export function createAuditWriter(db: DbClient): AuditWriter {
  return {
    async record(entry) {
      await db.auditLog.create({
        data: {
          actorType: "system",
          actorId: null,
          projectId: entry.projectId ?? null,
          action: entry.action,
          resource: entry.resource ?? null,
          resourceId: entry.resourceId ?? null,
          ...(entry.meta !== undefined && {
            meta: entry.meta,
          }),
        },
      });
    },
  };
}
