import type { ApiKey } from "@whk/db";
import type { Logger } from "@whk/observability";
import type { Redis } from "ioredis";
import { AppError } from "../../lib/errors.js";
import type { AuditService } from "../audit/audit.service.js";
import type { RequestMeta } from "../auth/auth.service.js";
import { generateApiKey, parseApiKey, verifySecret } from "./api-key-format.js";
import type { ApiKeysRepository } from "./api-keys.repository.js";

export interface ApiKeyPrincipal {
  id: string;
  projectId: string;
  scopes: readonly string[];
}

export class ApiKeysService {
  constructor(
    private readonly repo: ApiKeysRepository,
    private readonly audit: AuditService,
    private readonly redis: Redis,
    private readonly logger: Logger,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async create(
    projectId: string,
    actorId: string,
    input: { name: string; scopes: string[]; expiresAt: Date | null },
    meta: RequestMeta,
  ): Promise<{ key: ApiKey; fullKey: string }> {
    for (let attempt = 0; attempt < 3; attempt++) {
      const g = generateApiKey();
      const key = await this.repo.create({
        projectId,
        name: input.name,
        prefix: g.prefix,
        secretHash: g.secretHash,
        scopes: input.scopes,
        expiresAt: input.expiresAt,
      });
      if (key) {
        await this.audit.record({
          actorType: "user",
          actorId,
          projectId,
          action: "api_key.create",
          resource: "api_key",
          resourceId: key.id,
          meta: { scopes: input.scopes },
          ...meta,
        });
        return { key, fullKey: g.full }; // the only time the full key exists
      }
    }
    throw new AppError(500, "key_generation_failed", "Could not generate API key");
  }

  list(projectId: string): Promise<ApiKey[]> {
    return this.repo.listByProject(projectId);
  }

  async revoke(
    projectId: string,
    keyId: string,
    actorId: string,
    meta: RequestMeta,
  ): Promise<void> {
    const key = await this.repo.revoke(projectId, keyId);
    if (!key) throw new AppError(404, "api_key_not_found", "API key not found");
    await this.audit.record({
      actorType: "user",
      actorId,
      projectId,
      action: "api_key.revoke",
      resource: "api_key",
      resourceId: keyId,
      ...meta,
    });
  }

  async authenticate(raw: string): Promise<ApiKeyPrincipal> {
    const fail = () => new AppError(401, "invalid_api_key", "Invalid API key"); // one error for every cause
    const parsed = parseApiKey(raw);
    if (!parsed) throw fail();
    const key = await this.repo.findByPrefix(parsed.prefix);
    if (!key || !verifySecret(key.secretHash, parsed.secret)) throw fail();
    if (key.revokedAt || (key.expiresAt && key.expiresAt <= this.now())) throw fail();
    void this.touchLastUsed(key.id);
    return { id: key.id, projectId: key.projectId, scopes: key.scopes };
  }

  /** At most one DB write per key per minute; failures never affect the request. */
  private async touchLastUsed(id: string): Promise<void> {
    try {
      if ((await this.redis.set(`apikey:touch:${id}`, "1", "EX", 60, "NX")) === "OK") {
        await this.repo.touchLastUsed(id);
      }
    } catch (err) {
      this.logger.warn({ err, apiKeyId: id }, "failed to update last_used_at");
    }
  }
}
