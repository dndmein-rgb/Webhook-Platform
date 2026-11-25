import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { decodeSigningSecret, signPayload, verifySignature } from "../../src/index";

const rawKey = Buffer.from("0123456789abcdef0123456789abcdef");
const secret = `whsec_${rawKey.toString("base64")}`;
const otherSecret = `whsec_${Buffer.from("another-32-byte-key-for-tests!!").toString("base64")}`;
const body = '{"id":"evt_1"}';
const ts = 1_700_000_000;
const msgId = "msg_1";

describe("decodeSigningSecret", () => {
  it("strips the whsec_ prefix and decodes base64", () => {
    expect(decodeSigningSecret(secret).equals(rawKey)).toBe(true);
  });

  it("rejects a secret without the prefix", () => {
    expect(() => decodeSigningSecret("bad")).toThrow(/whsec_/);
  });
});

describe("signPayload", () => {
  it("emits the webhook-id, timestamp and a v1 signature", () => {
    const h = signPayload({ messageId: msgId, timestampSeconds: ts, body, secrets: [secret] });
    expect(h["webhook-id"]).toBe(msgId);
    expect(h["webhook-timestamp"]).toBe(String(ts));
    expect(h["webhook-signature"]).toMatch(/^v1,[A-Za-z0-9+/]+=*$/);
  });

  it("produces the HMAC-SHA256 of id.timestamp.body", () => {
    const h = signPayload({ messageId: msgId, timestampSeconds: ts, body, secrets: [secret] });
    const expected = createHmac("sha256", rawKey)
      .update(`${msgId}.${String(ts)}.${body}`, "utf8")
      .digest("base64");
    expect(h["webhook-signature"]).toBe(`v1,${expected}`);
  });

  it("emits one signature per secret during rotation, space-separated", () => {
    const h = signPayload({
      messageId: msgId,
      timestampSeconds: ts,
      body,
      secrets: [secret, otherSecret],
    });
    expect(h["webhook-signature"].split(" ")).toHaveLength(2);
  });
});

describe("verifySignature", () => {
  const headersFor = (sig?: string) => {
    const signed = signPayload({ messageId: msgId, timestampSeconds: ts, body, secrets: [secret] });
    return {
      id: msgId,
      timestamp: String(ts),
      signature: sig ?? signed["webhook-signature"],
    };
  };

  it("accepts a valid signature inside the tolerance window", () => {
    const r = verifySignature({ headers: headersFor(), body, secret, nowSeconds: ts + 10 });
    expect(r).toEqual({ ok: true });
  });

  it("accepts when one of several rotation signatures matches", () => {
    const signed = signPayload({
      messageId: msgId,
      timestampSeconds: ts,
      body,
      secrets: [otherSecret, secret],
    });
    const r = verifySignature({
      headers: { id: msgId, timestamp: String(ts), signature: signed["webhook-signature"] },
      body,
      secret,
      nowSeconds: ts,
    });
    expect(r.ok).toBe(true);
  });

  it("rejects a tampered body", () => {
    const r = verifySignature({ headers: headersFor(), body: body + " ", secret, nowSeconds: ts });
    expect(r).toEqual({ ok: false, reason: "no_matching_signature" });
  });

  it("rejects a signature made with the wrong secret", () => {
    const wrong = signPayload({
      messageId: msgId,
      timestampSeconds: ts,
      body,
      secrets: [otherSecret],
    });
    const r = verifySignature({
      headers: { id: msgId, timestamp: String(ts), signature: wrong["webhook-signature"] },
      body,
      secret,
      nowSeconds: ts,
    });
    expect(r).toEqual({ ok: false, reason: "no_matching_signature" });
  });

  it("rejects a timestamp outside the tolerance window", () => {
    const r = verifySignature({
      headers: headersFor(),
      body,
      secret,
      nowSeconds: ts + 10_000,
    });
    expect(r).toEqual({ ok: false, reason: "stale_timestamp" });
  });

  it("honors a custom tolerance", () => {
    const r = verifySignature({
      headers: headersFor(),
      body,
      secret,
      nowSeconds: ts + 50,
      toleranceSeconds: 10,
    });
    expect(r).toEqual({ ok: false, reason: "stale_timestamp" });
  });

  it("reports missing headers", () => {
    const r = verifySignature({
      headers: { id: undefined, timestamp: String(ts), signature: "v1,x" },
      body,
      secret,
      nowSeconds: ts,
    });
    expect(r).toEqual({ ok: false, reason: "missing_headers" });
  });

  it("reports missing headers when the timestamp is not an integer", () => {
    const r = verifySignature({
      headers: { id: msgId, timestamp: "not-a-number", signature: "v1,x" },
      body,
      secret,
      nowSeconds: ts,
    });
    expect(r).toEqual({ ok: false, reason: "missing_headers" });
  });
});
