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

export class EventsRepository {
  constructor(private readonly db: DbClient) {}

  findByIdempotencyKey(projectId: string, idempotencyKey: string): Promise<Event | null> {
    return this.db.event.findUnique({
      where: { projectId_idempotencyKey: { projectId, idempotencyKey } },
    });
  }

  /**
   * Inserts the event and its outbox row in one transaction.
   * Returns null if a concurrent request with the same key won the unique index.
   */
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

  /** Keyset pagination on (createdAt, id). Matches the deliveries index ordering. */
  listByProject(
    projectId: string,
    limit: number,
    cursor: { createdAt: Date; id: string } | null,
  ): Promise<Event[]> {
    return this.db.event.findMany({
      where: {
        projectId,
        ...(cursor && {
          OR: [
            { createdAt: { lt: cursor.createdAt } },
            { createdAt: cursor.createdAt, id: { lt: cursor.id } },
          ],
        }),
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit,
    });
  }

  findOwned(projectId: string, id: string): Promise<Event | null> {
    return this.db.event.findFirst({ where: { id, projectId } });
  }
}
