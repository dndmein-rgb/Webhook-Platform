import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  decryptSecret,
  encryptSecret,
  generateSigningSecret,
  parseKeyRing,
} from "../../src/lib/secret-crypto";

const key = (fill: number) => `${String(fill)}:${Buffer.alloc(32, fill).toString("base64")}`;
const ring = parseKeyRing(key(1), 1);

describe("secret crypto", () => {
  it("round-trips", () => {
    const token = encryptSecret(ring, "whsec_abc", "endpoint:e1");
    expect(decryptSecret(ring, token, "endpoint:e1")).toBe("whsec_abc");
  });

  it("uses a fresh nonce per call", () => {
    expect(encryptSecret(ring, "x", "a")).not.toBe(encryptSecret(ring, "x", "a"));
  });

  it("fails when the AAD does not match (ciphertext moved to another endpoint)", () => {
    const token = encryptSecret(ring, "whsec_abc", "endpoint:e1");
    expect(() => decryptSecret(ring, token, "endpoint:e2")).toThrow();
  });

  it("fails when the ciphertext is tampered with", () => {
    const parts = encryptSecret(ring, "whsec_abc", "a").split(":");
    const ct = Buffer.from(parts[4] ?? "", "base64url");
    ct[0] = (ct[0] ?? 0) ^ 0xff;
    parts[4] = ct.toString("base64url");
    expect(() => decryptSecret(ring, parts.join(":"), "a")).toThrow();
  });

  it("decrypts with an older key after rotation", () => {
    const old = encryptSecret(parseKeyRing(key(1), 1), "s", "a");
    const both = parseKeyRing(`${key(1)},${key(2)}`, 2);
    expect(decryptSecret(both, old, "a")).toBe("s");
  });

  it("rejects malformed envelopes", () => {
    expect(() => decryptSecret(ring, "nope", "a")).toThrow(/Malformed/);
    expect(() => decryptSecret(ring, "v1:9:a:b:c", "a")).toThrow(/Unknown encryption key/);
  });

  it("generates Standard Webhooks style secrets", () => {
    expect(generateSigningSecret()).toMatch(/^whsec_[A-Za-z0-9+/=]{44}$/);
  });
});

describe("parseKeyRing", () => {
  it("rejects a key of the wrong length", () => {
    expect(() => parseKeyRing(`1:${randomBytes(16).toString("base64")}`, 1)).toThrow(/32 bytes/);
  });

  it("rejects an active id that is not in the ring", () => {
    expect(() => parseKeyRing(key(1), 2)).toThrow(/not present/);
  });

  it("rejects duplicate ids", () => {
    expect(() => parseKeyRing(`${key(1)},${key(1)}`, 1)).toThrow(/Duplicate/);
  });

  it("rejects malformed entries", () => {
    expect(() => parseKeyRing("nocolon", 1)).toThrow(/<id>:<base64>/);
    expect(() => parseKeyRing(`0:${Buffer.alloc(32).toString("base64")}`, 0)).toThrow(
      /Invalid key id/,
    );
  });
});
