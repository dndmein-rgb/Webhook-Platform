import type { TxClient } from "@whk/db";
import type { EventBus, InboundMessage, OutboundMessage } from "./event-bus";

export class PostgresOutboxBus implements EventBus {
  async publish(tx: TxClient, msg: OutboundMessage): Promise<void> {
    await tx.outboxMessage.create({
      data: {
        eventId: msg.eventId,
        topic: msg.topic,
        key: msg.key,
        payload: msg.payload,
        ...(msg.traceContext !== undefined && { traceContext: msg.traceContext }),
      },
    });
  }

  subscribe(_topic: string, _handler: (msg: InboundMessage) => Promise<void>): void {
    throw new Error("Subscribe is driven by the fan-out role's poller, not the bus object");
  }
}
