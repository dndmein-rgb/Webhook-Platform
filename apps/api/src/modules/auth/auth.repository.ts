import { isUniqueViolation, type DbClient, type RefreshToken, type User, withTx } from "@whk/db";

export class AuthRepository {
  constructor(private readonly db: DbClient) {}

  findUserByEmail(email: string): Promise<User | null> {
    return this.db.user.findUnique({ where: { email } });
  }

  /** null = email already taken (unique violation, race-safe). */
  async createUser(data: { email: string; passwordHash: string }): Promise<User | null> {
    try {
      return await this.db.user.create({ data });
    } catch (err) {
      if (isUniqueViolation(err)) return null;
      throw err;
    }
  }

  createRefreshToken(data: {
    userId: string;
    familyId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<RefreshToken> {
    return this.db.refreshToken.create({ data });
  }

  findRefreshTokenByHash(tokenHash: string): Promise<RefreshToken | null> {
    return this.db.refreshToken.findUnique({ where: { tokenHash } });
  }

  /**
   * Atomic rotation. The conditional UPDATE is the winner election: under READ COMMITTED a
   * concurrent second UPDATE blocks on the row lock, re-checks `rotated_at IS NULL`, matches 0 rows.
   * Returns false if this caller lost.
   */
  rotateRefreshToken(
    old: Pick<RefreshToken, "id" | "userId" | "familyId">,
    next: { tokenHash: string; expiresAt: Date },
  ): Promise<boolean> {
    return withTx(this.db, async (tx) => {
      const { count } = await tx.refreshToken.updateMany({
        where: { id: old.id, rotatedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
        data: { rotatedAt: new Date() },
      });
      if (count !== 1) return false;
      await tx.refreshToken.create({
        data: { userId: old.userId, familyId: old.familyId, ...next },
      });
      return true;
    });
  }

  findUserById(id: string): Promise<User | null> {
    return this.db.user.findUnique({ where: { id } });
  }

  async revokeFamily(familyId: string): Promise<number> {
    const { count } = await this.db.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return count;
  }

  async revokeAllForUser(userId: string): Promise<number> {
    const { count } = await this.db.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return count;
  }
}
