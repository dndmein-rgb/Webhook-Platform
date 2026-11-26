import type { RefreshToken } from "@whk/db";
import type { Logger } from "@whk/observability";
import { AppError } from "../../lib/errors.js";
import type { AuditService } from "../audit/audit.service.js";
import type { AuthRepository } from "./auth.repository.js";
import type { LoginBody, RegisterBody } from "./auth.schemas.js";
import type { LoginLockout } from "./lockout.js";
import { hashPassword, verifyPassword } from "./password.js";
import {
  type AccessTokenService,
  hashToken,
  newFamilyId,
  newOpaqueToken,
  refreshExpiresAt,
} from "./tokens.js";

export interface RequestMeta {
  ip: string;
  userAgent?: string | undefined;
}

export interface AuthServiceDeps {
  repo: AuthRepository;
  lockout: LoginLockout;
  accessTokens: AccessTokenService;
  audit: AuditService;
  logger: Logger;
  getDummyHash: () => Promise<string>;
}

const INVALID_REFRESH = () =>
  new AppError(401, "invalid_refresh", "Invalid or expired refresh token");

export class AuthService {
  constructor(private readonly d: AuthServiceDeps) {}

  async register(body: RegisterBody, meta: RequestMeta) {
    // Hash before the uniqueness check so taken/new emails cost the same.
    const passwordHash = await hashPassword(body.password);
    const user = await this.d.repo.createUser({ email: body.email, passwordHash });
    if (!user) throw new AppError(409, "email_taken", "Unable to create account");
    await this.d.audit.record({
      actorType: "user",
      actorId: user.id,
      action: "auth.register",
      ...meta,
    });
    return { id: user.id, email: user.email };
  }

  async login(body: LoginBody, meta: RequestMeta) {
    if (await this.d.lockout.isLocked(body.email, meta.ip)) {
      throw new AppError(429, "too_many_attempts", "Too many failed attempts. Try again later.");
    }

    const user = await this.d.repo.findUserByEmail(body.email);
    const valid = await verifyPassword(
      user?.passwordHash ?? (await this.d.getDummyHash()),
      body.password,
    );

    if (!user || !valid) {
      await this.d.lockout.recordFailure(body.email, meta.ip);
      throw new AppError(401, "invalid_credentials", "Invalid email or password");
    }
    await this.d.lockout.clear(body.email, meta.ip);

    const refresh = newOpaqueToken();
    await this.d.repo.createRefreshToken({
      userId: user.id,
      familyId: newFamilyId(),
      tokenHash: refresh.hash,
      expiresAt: refreshExpiresAt(),
    });
    await this.d.audit.record({
      actorType: "user",
      actorId: user.id,
      action: "auth.login",
      ...meta,
    });

    return {
      accessToken: await this.d.accessTokens.sign(user.id),
      refreshToken: refresh.raw,
      user: { id: user.id, email: user.email },
    };
  }

  async me(userId: string) {
    const user = await this.d.repo.findUserById(userId);
    if (!user) throw new AppError(401, "unauthorized", "Authentication required");
    return { id: user.id, email: user.email };
  }

  async refresh(rawToken: string, meta: RequestMeta) {
    const existing = await this.d.repo.findRefreshTokenByHash(hashToken(rawToken));
    if (!existing || existing.revokedAt || existing.expiresAt <= new Date())
      throw INVALID_REFRESH();
    if (existing.rotatedAt) return this.rejectReuse(existing, meta);

    const next = newOpaqueToken();
    const won = await this.d.repo.rotateRefreshToken(existing, {
      tokenHash: next.hash,
      expiresAt: refreshExpiresAt(),
    });
    if (!won) return this.rejectReuse(existing, meta); // lost the race: indistinguishable from replay

    return {
      accessToken: await this.d.accessTokens.sign(existing.userId),
      refreshToken: next.raw,
    };
  }

  async logout(rawToken: string): Promise<void> {
    const existing = await this.d.repo.findRefreshTokenByHash(hashToken(rawToken));
    if (existing) await this.d.repo.revokeFamily(existing.familyId);
  }

  async logoutAll(userId: string, meta: RequestMeta): Promise<void> {
    await this.d.repo.revokeAllForUser(userId);
    await this.d.audit.record({
      actorType: "user",
      actorId: userId,
      action: "auth.logout_all",
      ...meta,
    });
  }

  private async rejectReuse(token: RefreshToken, meta: RequestMeta): Promise<never> {
    const revoked = await this.d.repo.revokeFamily(token.familyId);
    this.d.logger.warn(
      { userId: token.userId, familyId: token.familyId, revoked },
      "refresh token reuse detected",
    );
    await this.d.audit.record({
      actorType: "user",
      actorId: token.userId,
      action: "auth.refresh_reuse_detected",
      meta: { familyId: token.familyId, revoked },
      ...meta,
    });
    throw INVALID_REFRESH(); // same response as any other bad token: no oracle
  }
}
