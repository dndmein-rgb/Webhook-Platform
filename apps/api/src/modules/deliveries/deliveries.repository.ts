import type { DbClient, Delivery, DeliveryAttempt, Prisma } from "@whk/db";

export interface DeliveryFilter {
  status?: Delivery["status"];
  endpointId?: string;
  eventId?: string;
  from?: Date;
  to?: Date;
}

export class DeliveriesRepository {
  constructor(private readonly db: DbClient) {}

  /** Tenancy: deliveries are scoped through endpoint.projectId, never by id alone. */
  list(
    projectId: string,
    f: DeliveryFilter,
    cursor: { createdAt: Date; id: string } | null,
    limit: number,
  ) {
    const where: Prisma.DeliveryWhereInput = {
      endpoint: { projectId },
      ...(f.status && { status: f.status }),
      ...(f.endpointId && { endpointId: f.endpointId }),
      ...(f.eventId && { eventId: f.eventId }),
      ...((f.from ?? f.to) && {
        createdAt: { ...(f.from && { gte: f.from }), ...(f.to && { lte: f.to }) },
      }),
      ...(cursor && {
        OR: [
          { createdAt: { lt: cursor.createdAt } },
          { createdAt: cursor.createdAt, id: { lt: cursor.id } },
        ],
      }),
    };
    return this.db.delivery.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit + 1,
    });
  }

  findOwned(projectId: string, id: string): Promise<Delivery | null> {
    return this.db.delivery.findFirst({ where: { id, endpoint: { projectId } } });
  }

  attempts(deliveryId: string): Promise<DeliveryAttempt[]> {
    return this.db.deliveryAttempt.findMany({
      where: { deliveryId },
      orderBy: { attemptNo: "asc" },
      take: 200,
    });
  }
}
