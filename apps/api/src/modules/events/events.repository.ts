import {
  isUniqueViolation,
  type Prisma,
  withTx,
  type DbClient,
  type Event,
  type TxClient,
} from "@whk/db";

export interface NewEvent {
  projectId: string;
  type: string;
  payload: Prisma.InputJsonObject;
  payloadHash: string;
  idempotencyKey: string;
}

export interface EventFilter {
  type?: string | undefined;
  from?: Date | undefined;
  to?: Date | undefined;
}

export class EventsRepository {
  constructor(private readonly db: DbClient) {}

  findByIdempotencyKey(projectId: string, idempotencyKey: string): Promise<Event | null> {
    return this.db.event.findUnique({
      where: { projectId_idempotencyKey: { projectId, idempotencyKey } },
    });
  }

  async createWithOutbox(
    data: NewEvent,
    publish: (tx: TxClient, eventId: string) => Promise<void>,
  ): Promise<Event | null> {
    try {
      return await withTx(this.db, async (tx) => {
        const event = await tx.event.create({ data });
        await publish(tx, event.id);
        return event;
      });
    } catch (err) {
      if (isUniqueViolation(err)) return null;
      throw err;
    }
  }

  /** Keyset pagination on (createdAt, id) with optional type prefix and date range. */
  listByProject(
    projectId: string,
    limit: number,
    cursor: { createdAt: Date; id: string } | null,
    f: EventFilter = {},
  ): Promise<Event[]> {
    const range: Prisma.DateTimeFilter | undefined =
      f.from || f.to
        ? {
            ...(f.from ? { gte: f.from } : {}),
            ...(f.to ? { lte: f.to } : {}),
          }
        : undefined;

    return this.db.event.findMany({
      where: {
        projectId,
        ...(f.type ? { type: { startsWith: f.type } } : {}),
        ...(range ? { createdAt: range } : {}),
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

  findOwned(projectId: string, id: string): Promise<Event | null> {
    return this.db.event.findFirst({ where: { id, projectId } });
  }

  async deleteOwned(projectId: string, id: string): Promise<boolean> {
    const { count } = await this.db.event.deleteMany({ where: { id, projectId } });
    return count === 1;
  }
}
