import { withTx, type DbClient, type Endpoint, type EndpointStatus } from "@whk/db";

export interface NewEndpoint {
  id: string;
  projectId: string;
  url: string;
  eventTypes: string[];
  timeoutMs: number;
  rateLimitPerMin: number | null;
}

export interface EndpointUpdate {
  url?: string;
  eventTypes?: string[];
  timeoutMs?: number;
  rateLimitPerMin?: number | null;
}

// Every method takes projectId or an id that was already tenant-checked.
export class EndpointsRepository {
  constructor(private readonly db: DbClient) {}

  createWithSecret(e: NewEndpoint, ciphertext: string): Promise<Endpoint> {
    return withTx(this.db, async (tx) => {
      const endpoint = await tx.endpoint.create({ data: e });
      await tx.endpointSecret.create({
        data: { endpointId: endpoint.id, version: 1, ciphertext },
      });
      return endpoint;
    });
  }

  listByProject(projectId: string): Promise<Endpoint[]> {
    return this.db.endpoint.findMany({
      where: { projectId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 100,
    });
  }

  findOwned(projectId: string, id: string): Promise<Endpoint | null> {
    return this.db.endpoint.findFirst({ where: { id, projectId } });
  }

  async update(projectId: string, id: string, data: EndpointUpdate): Promise<Endpoint | null> {
    const rows = await this.db.endpoint.updateManyAndReturn({
      where: { id, projectId },
      data,
    });
    return rows[0] ?? null;
  }

  /** Compare-and-set: only transitions from an allowed state succeed. */
  /** Compare-and-set: only transitions from an allowed state succeed. */
  async setStatusIf(
    projectId: string,
    id: string,
    from: readonly EndpointStatus[],
    to: EndpointStatus,
    reset: { consecutiveFailures?: number; probeFailures?: number } = {},
  ): Promise<Endpoint | null> {
    const rows = await this.db.endpoint.updateManyAndReturn({
      where: { id, projectId, status: { in: [...from] } },
      data: { status: to, ...reset },
    });
    return rows[0] ?? null;
  }

  async delete(projectId: string, id: string): Promise<boolean> {
    const { count } = await this.db.endpoint.deleteMany({ where: { id, projectId } });
    return count === 1;
  }

  /**
   * Retires the current secret into the grace window and inserts the next version.
   * Concurrent rotations collide on the partial unique index, surfacing as P2002.
   */
  rotateSecret(endpointId: string, ciphertext: string, graceEndsAt: Date): Promise<number> {
    return withTx(this.db, async (tx) => {
      await tx.endpointSecret.updateMany({
        where: { endpointId, expiresAt: null },
        data: { expiresAt: graceEndsAt },
      });
      const last = await tx.endpointSecret.findFirst({
        where: { endpointId },
        orderBy: { version: "desc" },
        select: { version: true },
      });
      const version = (last?.version ?? 0) + 1;
      await tx.endpointSecret.create({ data: { endpointId, version, ciphertext } });
      return version;
    });
  }

  /** Most recent successful and failed attempts for one endpoint. Read-only. */
  async attemptSummary(endpointId: string) {
    const [lastSuccess, lastError] = await Promise.all([
      this.db.deliveryAttempt.findFirst({
        where: { statusCode: { gte: 200, lte: 299 }, delivery: { endpointId } },
        orderBy: { createdAt: "desc" },
        select: { createdAt: true, statusCode: true, latencyMs: true },
      }),
      this.db.deliveryAttempt.findFirst({
        where: {
          OR: [{ errorType: { not: null } }, { statusCode: { gte: 400 } }],
          delivery: { endpointId },
        },
        orderBy: { createdAt: "desc" },
        select: { createdAt: true, statusCode: true, errorType: true, responseBody: true },
      }),
    ]);
    return { lastSuccess, lastError };
  }
}
