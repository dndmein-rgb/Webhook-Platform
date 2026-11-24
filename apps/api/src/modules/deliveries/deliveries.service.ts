import { NotFoundError } from "../../lib/errors.js";
import { decodeCursor, encodeCursor } from "../../lib/cursor.js";
import type { DeliveriesRepository, DeliveryFilter } from "./deliveries.repository.js";

export class DeliveriesService {
  constructor(private readonly repo: DeliveriesRepository) {}

  async list(projectId: string, f: DeliveryFilter, cursorRaw: string | undefined, limit: number) {
    const c = decodeCursor(cursorRaw);
    const rows = await this.repo.list(
      projectId,
      f,
      c ? { createdAt: new Date(c.createdAt), id: c.id } : null,
      limit,
    );
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const last = page.at(-1);
    return {
      data: page,
      nextCursor:
        hasMore && last
          ? encodeCursor({ createdAt: last.createdAt.toISOString(), id: last.id })
          : null,
    };
  }

  async attempts(projectId: string, deliveryId: string) {
    const delivery = await this.repo.findOwned(projectId, deliveryId);
    if (!delivery) throw new NotFoundError("Delivery not found");
    return this.repo.attempts(deliveryId);
  }
}
