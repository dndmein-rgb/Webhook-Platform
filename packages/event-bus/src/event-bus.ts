import type { Prisma, TxClient } from "@whk/db";

export interface OutboundMessage {
  eventId: string;
  topic: string;
  key: string;
  payload: Prisma.InputJsonObject;
  traceContext?: Prisma.InputJsonObject | undefined;
}

export interface InboundMessage {
  id: string;
  topic: string;
  key: string;
  payload: Prisma.JsonObject;
}

export interface EventBus {
  /** Must be called inside the caller's transaction so the message commits atomically with state. */
  publish(tx: TxClient, msg: OutboundMessage): Promise<void>;
  /** Consumer side; the Postgres implementation drives this from the fan-out role. */
  subscribe(topic: string, handler: (msg: InboundMessage) => Promise<void>): void;
}
