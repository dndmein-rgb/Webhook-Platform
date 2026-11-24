import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPrismaClient, type DbClient } from "@whk/db";
import { AuditRepository } from "../../src/modules/audit/audit.repository";
import { AuditService } from "../../src/modules/audit/audit.service";
import { parseKeyRing } from "../../src/lib/secret-crypto";
import { EndpointsRepository } from "../../src/modules/endpoints/endpoints.repository";
import { EndpointsService } from "../../src/modules/endpoints/endpoints.service";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is required");

const db: DbClient = createPrismaClient(url);
const meta = { ip: "127.0.0.1" };
const service = new EndpointsService({
  repo: new EndpointsRepository(db),
  audit: new AuditService(new AuditRepository(db)),
  keyRing: parseKeyRing(`1:${randomBytes(32).toString("base64")}`, 1),
  resolve: () => Promise.resolve(["93.184.216.34"]),
  options: { allowHttp: false, allowPrivateNetworks: false, graceHours: 24 },
});

const email = "bk@test.local";
let user: string;
let project: string;

beforeAll(async () => {
  await db.user.deleteMany({ where: { email } });
  user = (await db.user.create({ data: { email, passwordHash: "x" } })).id;
  project = (await db.project.create({ data: { name: "P", ownerId: user } })).id;
});

afterAll(async () => {
  await db.user.deleteMany({ where: { email } });
  await db.$disconnect();
});

describe("user pause vs breaker", () => {
  it("user pause sets user_paused, not paused", async () => {
    const { endpoint } = await service.create(
      project,
      user,
      { url: "https://hooks.example.com/p1", eventTypes: ["*"], timeoutMs: 10_000 },
      meta,
    );
    const paused = await service.pause(project, endpoint.id, user, meta);
    expect(paused.status).toBe("user_paused");
  });

  it("user cannot resume an endpoint the breaker is recovering", async () => {
    const { endpoint } = await service.create(
      project,
      user,
      { url: "https://hooks.example.com/p2", eventTypes: ["*"], timeoutMs: 10_000 },
      meta,
    );
    await db.endpoint.update({ where: { id: endpoint.id }, data: { status: "paused" } });
    await expect(service.resume(project, endpoint.id, user, meta)).rejects.toMatchObject({
      status: 409,
    });
  });

  it("resume from disabled clears breaker counters", async () => {
    const { endpoint } = await service.create(
      project,
      user,
      { url: "https://hooks.example.com/p3", eventTypes: ["*"], timeoutMs: 10_000 },
      meta,
    );
    await db.endpoint.update({
      where: { id: endpoint.id },
      data: { status: "disabled", consecutiveFailures: 9, probeFailures: 3 },
    });
    const resumed = await service.resume(project, endpoint.id, user, meta);
    expect(resumed.status).toBe("active");
    expect(resumed.consecutiveFailures).toBe(0);
    expect(resumed.probeFailures).toBe(0);
  });
});
