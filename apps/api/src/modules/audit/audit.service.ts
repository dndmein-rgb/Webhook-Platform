import { decodeCursor, encodeCursor } from "../../lib/cursor.js";
import type { AuditEntry, AuditRepository } from "./audit.repository.js";

export class AuditService {
  constructor(private readonly repo: AuditRepository) {}

  /** Awaited by callers on purpose: a security event we can't record should fail the action. */
  record(entry: AuditEntry): Promise<void> {
    return this.repo.insert(entry);
  }

  /**
   * Activity feed for a project. IP address and user agent are deliberately not returned;
   * the feed is for the project team, not a forensic log.
   */
  async listForProject(projectId: string, cursorRaw: string | undefined, limit: number) {
    const c = decodeCursor(cursorRaw);
    const rows = await this.repo.listByProject(
      projectId,
      limit + 1,
      c ? { createdAt: new Date(c.createdAt), id: c.id } : null,
    );
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const last = page.at(-1);
    return {
      data: page.map((r) => ({
        id: r.id,
        actorType: r.actorType,
        actorId: r.actorId,
        action: r.action,
        resource: r.resource,
        resourceId: r.resourceId,
        meta: r.meta,
        createdAt: r.createdAt,
      })),
      nextCursor:
        hasMore && last
          ? encodeCursor({ createdAt: last.createdAt.toISOString(), id: last.id })
          : null,
    };
  }
}
