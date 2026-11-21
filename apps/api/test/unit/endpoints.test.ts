import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPrismaClient, type DbClient } from "@whk/db";
import { AuditRepository } from "../../src/modules/audit/audit.repository";
import { AuditService } from "../../src/modules/audit/audit.service";
import { parseKeyRing } from "../../src/lib/secret-crypto";
import { EndpointsRepository } from "../../src/modules/endpoints/endpoints.repository";
import { EndpointsService } from "../../src/modules/endpoints/endpoints.service";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is required for integration tests");

const db: DbClient = createPrismaClient(url);
const meta = { ip: "127.0.0.1" };
const keyRing = parseKeyRing(`1:${randomBytes(32).toString("base64")}`, 1);

const service = new EndpointsService({
  repo: new EndpointsRepository(db),
  audit: new AuditService(new AuditRepository(db)),
  keyRing,
  resolve: () => Promise.resolve(["93.184.216.34"]),
  options: {
    allowHttp: false,
    allowPrivateNetworks: false,
    graceHours: 24,
  },
});

const emails = ["ep-a@test.local", "ep-b@test.local"];
let userA: string;
let userB: string;
let projectA: string;
let projectB: string;

beforeAll(async () => {
  await db.user.deleteMany({ where: { email: { in: emails } } });
  const a = await db.user.create({ data: { email: emails[0]!, passwordHash: "x" } });
  const b = await db.user.create({ data: { email: emails[1]!, passwordHash: "x" } });
  userA = a.id;
  userB = b.id;
  projectA = (await db.project.create({ data: { name: "A", ownerId: userA } })).id;
  projectB = (await db.project.create({ data: { name: "B", ownerId: userB } })).id;
});

afterAll(async () => {
  await db.user.deleteMany({ where: { email: { in: emails } } }); // cascades projects, endpoints, secrets
  await db.$disconnect();
});

describe("endpoints tenancy", () => {
  it("returns 404 for another tenant's endpoint and hides it from listings", async () => {
    const { endpoint } = await service.create(
      projectA,
      userA,
      { url: "https://hooks.example.com/a", eventTypes: ["*"], timeoutMs: 10_000 },
      meta,
    );

    await expect(service.get(projectB, endpoint.id)).rejects.toMatchObject({ status: 404 });
    await expect(service.pause(projectB, endpoint.id, userB, meta)).rejects.toMatchObject({
      status: 404,
    });
    expect((await service.list(projectB)).map((e) => e.id)).not.toContain(endpoint.id);
  });

  it("rejects SSRF targets at creation", async () => {
    await expect(
      service.create(
        projectA,
        userA,
        { url: "https://127.0.0.1/hook", eventTypes: ["*"], timeoutMs: 10_000 },
        meta,
      ),
    ).rejects.toMatchObject({ status: 422, code: "endpoint_url_rejected" });
  });
});

describe("secret rotation", () => {
  it("keeps exactly one current secret under concurrent rotation", async () => {
    const { endpoint } = await service.create(
      projectA,
      userA,
      { url: "https://hooks.example.com/rot", eventTypes: ["*"], timeoutMs: 10_000 },
      meta,
    );

    const results = await Promise.allSettled([
      service.rotateSecret(projectA, endpoint.id, userA, meta),
      service.rotateSecret(projectA, endpoint.id, userA, meta),
    ]);

    for (const r of results) {
      if (r.status === "rejected") expect(r.reason).toMatchObject({ status: 409 });
    }

    const rows = await db.endpointSecret.findMany({ where: { endpointId: endpoint.id } });
    expect(rows.filter((r) => r.expiresAt === null)).toHaveLength(1);
    expect(rows.length).toBe(1 + results.filter((r) => r.status === "fulfilled").length);
  });
});
