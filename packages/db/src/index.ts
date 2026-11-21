import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "./generated/prisma/client.js";

export * from "./generated/prisma/client.js";

export type DbClient = PrismaClient;
export type TxClient = Prisma.TransactionClient;

export function createPrismaClient(connectionString: string): PrismaClient {
  // v7 driver adapters use node-pg's pool defaults; set limits explicitly.
  const adapter = new PrismaPg({ connectionString, max: 10, connectionTimeoutMillis: 5_000 });
  return new PrismaClient({ adapter, log: ["error", "warn"] });
}

export function withTx<T>(db: PrismaClient, fn: (tx: TxClient) => Promise<T>): Promise<T> {
  return db.$transaction(fn);
}

export function isUniqueViolation(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
}
