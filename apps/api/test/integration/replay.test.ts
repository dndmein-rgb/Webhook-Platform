import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPrismaClient, type DbClient } from "@whk/db";
import { AuditRepository } from "../../src/modules/audit/audit.repository";
import { AuditService } from "../../src/modules/audit/audit.service";
import { ReplayService } from "../../src/modules/replay/replay.service";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is required");

const db: DbClient = createPrismaClient(url);
const audit = new AuditService(new AuditRepository(db));
const replay = new ReplayService(db, audit);
const meta = { ip: "127.0.0.1" };
const emails = ["rp-a@test.local", "rp-b@test.local"];

let userA: string;
let userB: string;
let projectA: string;
let deliveryA: string;
let eventA: string;

beforeAll(async () => {
  await db.user.deleteMany({ where: { email: { in: emails } } });
  userA = (await db.user.create({ data: { email: emails[0]!, passwordHash: "x" } })).id;
  userB = (await db.user.create({ data: { email: emails[1]!, passwordHash: "x" } })).id;
  projectA = (await db.project.create({ data: { name: "A", ownerId: userA } })).id;
  const endpoint = await db.endpoint.create({
    data: { projectId: projectA, url: "https://hooks.example.com/r", eventTypes: ["*"] },
  });
  const event = await db.event.create({
    data: {
      projectId: projectA,
      type: "order.created",
      payload: { a: 1 },
      payloadHash: "h",
      idempotencyKey: randomBytes(8).toString("hex"),
    },
  });
  eventA = event.id;
  const d = await db.delivery.create({
    data: {
      eventId: event.id,
      endpointId: endpoint.id,
      dedupeKey: `${event.id}:${endpoint.id}`,
    },
  });
  deliveryA = d.id;
});

afterAll(async () => {
  await db.user.deleteMany({ where: { email: { in: emails } } });
  await db.$disconnect();
});

describe("replay", () => {
  it("creates a new delivery linked to the original and leaves the original untouched", async () => {
    const before = await db.delivery.findUniqueOrThrow({ where: { id: deliveryA } });
    const r = await replay.replayDelivery(projectA, deliveryA, userA, meta);
    const created = await db.delivery.findUniqueOrThrow({ where: { id: r.deliveryIds[0]! } });
    const after = await db.delivery.findUniqueOrThrow({ where: { id: deliveryA } });

    expect(created.replayOfId).toBe(deliveryA);
    expect(created.dedupeKey).toContain(`:replay:${r.replayId}`);
    expect(after.status).toBe(before.status);
    expect(after.attemptCount).toBe(before.attemptCount);
  });

  it("returns 404 when another tenant replays the delivery", async () => {
    await expect(
      replay.replayDelivery("other-project", deliveryA, userB, meta),
    ).rejects.toMatchObject({
      status: 404,
    });
  });

  it("returns 404 for an event with no deliveries in this project", async () => {
    await expect(replay.replayEvent("other-project", eventA, userB, meta)).rejects.toMatchObject({
      status: 404,
    });
  });
});
