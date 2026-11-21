import { describe, expect, it } from "vitest";
import { loadEnv } from "../../src/config/env";

const valid = {
  DATABASE_URL: "postgresql://u:p@localhost:5433/db",
  REDIS_URL: "redis://localhost:6380",
  JWT_KID: "test-kid",
  // Minimal PEM-shaped values — loadEnv only checks non-empty + \\n → newline transform.
  JWT_PRIVATE_KEY_PEM: "-----BEGIN PRIVATE KEY-----\\nTEST\\n-----END PRIVATE KEY-----",
  JWT_PUBLIC_KEY_PEM: "-----BEGIN PUBLIC KEY-----\\nTEST\\n-----END PUBLIC KEY-----",
  SECRET_ENCRYPTION_KEYS: "1:" + Buffer.alloc(32, 1).toString("base64"),
  SECRET_ENCRYPTION_ACTIVE_KEY_ID: "1",
};

describe("loadEnv", () => {
  it("applies defaults", () => {
    const env = loadEnv(valid);
    expect(env.PORT).toBe(3000);
    expect(env.NODE_ENV).toBe("development");
    expect(env.LOG_LEVEL).toBe("info");
    expect(env.TRUST_PROXY_HOPS).toBe(0);
    expect(env.CORS_ORIGINS).toEqual([]);
  });

  it("coerces numbers", () => {
    expect(loadEnv({ ...valid, PORT: "8080" }).PORT).toBe(8080);
  });

  it("normalizes PEM escaped newlines", () => {
    const env = loadEnv(valid);
    expect(env.JWT_PRIVATE_KEY_PEM).toContain("\n");
    expect(env.JWT_PRIVATE_KEY_PEM).not.toContain("\\n");
  });

  it("parses CORS origins allowlist", () => {
    expect(
      loadEnv({ ...valid, CORS_ORIGINS: "https://a.test, https://b.test" }).CORS_ORIGINS,
    ).toEqual(["https://a.test", "https://b.test"]);
  });

  it("fails fast and names the bad variable", () => {
    expect(() => loadEnv({ REDIS_URL: valid.REDIS_URL })).toThrow(/DATABASE_URL/);
  });

  it("rejects missing JWT config", () => {
    const { JWT_KID: _kid, ...withoutKid } = valid;
    expect(() => loadEnv(withoutKid)).toThrow(/JWT_KID/);
  });

  it("rejects an out-of-range port", () => {
    expect(() => loadEnv({ ...valid, PORT: "70000" })).toThrow(/PORT/);
  });
});
