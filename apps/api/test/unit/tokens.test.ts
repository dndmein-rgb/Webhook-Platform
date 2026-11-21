// apps/api/test/unit/tokens.test.ts
import { generateKeyPairSync } from "node:crypto";
import { importPKCS8, SignJWT } from "jose";
import { describe, expect, it, beforeAll } from "vitest";
import { createAccessTokenService, type AccessTokenService } from "../../src/modules/auth/tokens";

const { privateKey, publicKey } = generateKeyPairSync("ed25519", {
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
});

const b64url = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");

let svc: AccessTokenService;
let key: Awaited<ReturnType<typeof importPKCS8>>;

beforeAll(async () => {
  svc = await createAccessTokenService({
    kid: "k1",
    privateKeyPem: privateKey,
    publicKeysPem: { k1: publicKey },
  });
  key = await importPKCS8(privateKey, "EdDSA");
});

const sign = (kid: string, overrides: { exp?: number; aud?: string } = {}) =>
  new SignJWT({})
    .setProtectedHeader({ alg: "EdDSA", kid })
    .setSubject("user_1")
    .setIssuer("whk-api")
    .setAudience(overrides.aud ?? "whk-api")
    .setIssuedAt()
    .setExpirationTime(overrides.exp ?? "15m")
    .sign(key);

describe("access token verification", () => {
  it("accepts a valid token", async () => {
    expect(await svc.verify(await svc.sign("user_1"))).toEqual({ userId: "user_1" });
  });

  it("rejects an expired token", async () => {
    const past = Math.floor(Date.now() / 1000) - 60;
    await expect(svc.verify(await sign("k1", { exp: past }))).rejects.toThrow();
  });

  it("rejects an unknown kid", async () => {
    await expect(svc.verify(await sign("other"))).rejects.toThrow();
  });

  it("rejects the wrong audience", async () => {
    await expect(svc.verify(await sign("k1", { aud: "someone-else" }))).rejects.toThrow();
  });

  it("rejects a tampered payload", async () => {
    const [h, , s] = (await svc.sign("user_1")).split(".");
    const forged = b64url({ sub: "admin", iss: "whk-api", aud: "whk-api", exp: 9999999999 });
    if (!h || !forged || !s) {
      throw new Error("Invalid JWT test setup");
    }

    await expect(svc.verify(`${h}.${forged}.${s}`)).rejects.toThrow();
  });

  it("rejects alg:none", async () => {
    const token = `${b64url({ alg: "none", typ: "JWT", kid: "k1" })}.${b64url({
      sub: "admin",
      iss: "whk-api",
      aud: "whk-api",
      exp: 9999999999,
    })}.`;
    await expect(svc.verify(token)).rejects.toThrow();
  });
});
