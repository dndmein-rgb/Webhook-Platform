import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verify, WebhookVerificationError } from "../../src/index";

const secret = "whsec_" + Buffer.from("test-key-32-bytes-long-for-hmac!!").toString("base64");
const id = "msg_1";
const ts = 1_700_000_000;
const body = '{"type":"order.created"}';
const now = () => new Date(ts * 1000);

function sign(b: string, t = ts, mid = id): string {
  const key = Buffer.from(secret.slice("whsec_".length), "base64");
  const d = createHmac("sha256", key)
    .update(`${mid}.${String(t)}.${b}`, "utf8")
    .digest("base64");
  return `v1,${d}`;
}

const headers = (sig = sign(body)) => ({
  "webhook-id": id,
  "webhook-timestamp": String(ts),
  "webhook-signature": sig,
});

describe("verify", () => {
  it("accepts a valid signature", () => {
    expect(() => {
      verify(body, headers(), secret, { now });
    }).not.toThrow();
  });

  it("rejects a tampered body", () => {
    expect(() => {
      verify(body + " ", headers(), secret, { now });
    }).toThrow(WebhookVerificationError);
    expect(() => {
      verify(body + " ", headers(), secret, { now });
    }).toThrow(/no_matching_signature/);
  });

  it("accepts when any one of several rotation signatures matches", () => {
    const sig = `v1,AAAA ${sign(body)}`;
    expect(() => {
      verify(body, headers(sig), secret, { now });
    }).not.toThrow();
  });

  it("rejects a stale timestamp", () => {
    const late = () => new Date((ts + 301) * 1000);
    expect(() => {
      verify(body, headers(), secret, { now: late });
    }).toThrow(WebhookVerificationError);
  });

  it("rejects missing headers", () => {
    expect(() => {
      verify(body, {}, secret, { now });
    }).toThrow(/missing_headers/);
  });

  it("rejects a secret without the whsec_ prefix", () => {
    expect(() => {
      verify(body, headers(), "bad", { now });
    }).toThrow(/invalid_secret/);
  });
});
