import type { AuditEntry, AuditRepository } from "./audit.repository.js";

export class AuditService {
  constructor(private readonly repo: AuditRepository) {}

  /** Awaited by callers on purpose: a security event we can't record should fail the action. */
  record(entry: AuditEntry): Promise<void> {
    return this.repo.insert(entry);
  }
}
