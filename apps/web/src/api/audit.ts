import { api, buildQuery } from "./client";
import type { AuditEntry, Page } from "./types";

export function listAudit(projectId: string, cursor?: string): Promise<Page<AuditEntry>> {
  return api<Page<AuditEntry>>(
    `/v1/projects/${projectId}/audit-logs${buildQuery({ cursor, limit: 50 })}`,
  );
}
