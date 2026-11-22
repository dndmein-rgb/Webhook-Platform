import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "./generated/prisma/client.js";

export * from "./generated/prisma/client.js";

export type DbClient = PrismaClient;
export type TxClient = Prisma.TransactionClient;

export function createPrismaClient(connectionString: string): PrismaClient {
  const adapter = new PrismaPg({ connectionString, max: 10, connectionTimeoutMillis: 5_000 });
  return new PrismaClient({ adapter, log: ["error", "warn"] });
}

export const TX_DEFAULTS = {
  maxWait: 2_000, // ms to wait for a connection from the pool
  timeout: 10_000, // ms the transaction may run before Prisma aborts it
} as const;

export interface TxOptions {
  isolationLevel?: Prisma.TransactionIsolationLevel;
}

export function withTx<T>(
  db: PrismaClient,
  fn: (tx: TxClient) => Promise<T>,
  options: TxOptions = {},
): Promise<T> {
  return db.$transaction(fn, { ...TX_DEFAULTS, ...options });
}

export function isUniqueViolation(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
}

export function deliveryDedupeKey(eventId: string, endpointId: string): string {
  return `${eventId}:${endpointId}`;
}
