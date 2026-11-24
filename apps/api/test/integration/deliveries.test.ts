import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPrismaClient, type DbClient } from "@whk/db";
import { DeliveriesRepository } from "../../src/modules/deliveries/deliveries.repository";
import { DeliveriesService } from "../../src/modules/deliveries/deliveries.service";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is required");

const db: DbClient = createPrismaClient(url);
const svc = new DeliveriesService(new DeliveriesRepository(db));
const email = "obs@test.local";
let projectId: string;
let eventId: string;

beforeAll(async () => {
  await db.user.deleteMany({ where: { email } });
  const u = await db.user.create({ data: { email, passwordHash: "x" } });
  projectId = (await db.project.create({ data: { name: "O", ownerId: u.id } })).id;
  const ep = await db.endpoint.create({
    data: { projectId, url: "https://hooks.example.com/o", eventTypes: ["*"] },
  });
  const ev = await db.event.create({
    data: { projectId, type: "x", payload: {}, payloadHash: "h", idempotencyKey: "k1" },
  });
  eventId = ev.id;
  const d = await db.delivery.create({
    data: {
      eventId,
      endpointId: ep.id,
      dedupeKey: `${eventId}:${ep.id}`,
      status: "dead",
      deadReason: "http_400",
    },
  });
  await db.deliveryAttempt.create({
    data: { deliveryId: d.id, attemptNo: 1, statusCode: 400, latencyMs: 12 },
  });
});

afterAll(async () => {
  await db.user.deleteMany({ where: { email } });
  await db.$disconnect();
});

describe("why was event X not delivered", () => {
  it("returns the dead delivery with its reason, filtered by event", async () => {
    const page = await svc.list(projectId, { eventId }, undefined, 10);
    expect(page.data).toHaveLength(1);
    expect(page.data[0]).toMatchObject({ status: "dead", deadReason: "http_400" });
  });

  it("returns the attempt history with the status code", async () => {
    const page = await svc.list(projectId, { eventId }, undefined, 10);
    const attempts = await svc.attempts(projectId, page.data[0]!.id);
    expect(attempts[0]).toMatchObject({ statusCode: 400, attemptNo: 1 });
  });

  it("hides deliveries from another tenant", async () => {
    const page = await svc.list("other-project", { eventId }, undefined, 10);
    expect(page.data).toHaveLength(0);
  });
});
