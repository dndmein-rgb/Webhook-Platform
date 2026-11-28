import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPrismaClient, type DbClient } from "@whk/db";
import { PostgresOutboxBus } from "@whk/event-bus";
import { AuditRepository } from "../../src/modules/audit/audit.repository";
import { AuditService } from "../../src/modules/audit/audit.service";
import { EventsRepository } from "../../src/modules/events/events.repository";
import { EventsService } from "../../src/modules/events/events.service";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is required");

const db: DbClient = createPrismaClient(url);
const email = "sendtest@test.local";
let userId: string;
let projectId: string;

const countSubscribers = async (pid: string, type: string) => {
  const rows = await db.endpoint.findMany({
    where: { projectId: pid, status: "active" },
    select: { eventTypes: true },
  });
  return rows.filter((r) =>
    r.eventTypes.some(
      (p) => p === "*" || p === type || (p.endsWith(".*") && type.startsWith(p.slice(0, -1))),
    ),
  ).length;
};

const events = new EventsService(
  new EventsRepository(db),
  new PostgresOutboxBus(),
  new AuditService(new AuditRepository(db)),
  countSubscribers,
);

beforeAll(async () => {
  await db.user.deleteMany({ where: { email } });
  userId = (await db.user.create({ data: { email, passwordHash: "x" } })).id;
  projectId = (await db.project.create({ data: { name: "T", ownerId: userId } })).id;
});

afterAll(async () => {
  await db.user.deleteMany({ where: { email } });
  await db.$disconnect();
});

describe("sendTest", () => {
  it("refuses with no_endpoints when nothing subscribes to test.ping", async () => {
    await expect(events.sendTest(projectId, userId)).rejects.toMatchObject({
      status: 422,
      code: "no_endpoints",
    });
  });

  it("stores the event and writes an outbox row when a wildcard endpoint exists", async () => {
    await db.endpoint.create({
      data: {
        projectId,
        url: `https://hooks.example.com/${randomBytes(4).toString("hex")}`,
        eventTypes: ["*"],
      },
    });

    const result = await events.sendTest(projectId, userId);

    expect(result.replayed).toBe(false);
    expect(result.event.type).toBe("test.ping");
    const outbox = await db.outboxMessage.findFirst({ where: { eventId: result.event.id } });
    expect(outbox).not.toBeNull();
  });
});
