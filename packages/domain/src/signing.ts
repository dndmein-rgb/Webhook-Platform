import { createHmac, timingSafeEqual } from "node:crypto";

export interface SignedHeaders {
  "webhook-id": string;
  "webhook-timestamp": string;
  "webhook-signature": string;
}

const SECRET_PREFIX = "whsec_";
export const DEFAULT_TOLERANCE_SECONDS = 5 * 60;

/** The secret is "whsec_" + base64 of raw key bytes. Strip the prefix before HMAC. */
export function decodeSigningSecret(secret: string): Buffer {
  if (!secret.startsWith(SECRET_PREFIX)) {
    throw new Error("signing secret must start with whsec_");
  }
  return Buffer.from(secret.slice(SECRET_PREFIX.length), "base64");
}

export function signPayload(input: {
  messageId: string;
  timestampSeconds: number;
  body: string;
  secrets: readonly string[];
}): SignedHeaders {
  const toSign = `${input.messageId}.${String(input.timestampSeconds)}.${input.body}`;
  // During rotation, emit one signature per active secret. Receivers accept any match.
  const signatures = input.secrets.map((secret) => {
    const digest = createHmac("sha256", decodeSigningSecret(secret))
      .update(toSign, "utf8")
      .digest("base64");
    return `v1,${digest}`;
  });
  return {
    "webhook-id": input.messageId,
    "webhook-timestamp": String(input.timestampSeconds),
    "webhook-signature": signatures.join(" "),
  };
}

export type VerifyFailure = "missing_headers" | "stale_timestamp" | "no_matching_signature";

export function verifySignature(input: {
  headers: { id: string | undefined; timestamp: string | undefined; signature: string | undefined };
  body: string;
  secret: string;
  nowSeconds: number;
  toleranceSeconds?: number;
}): { ok: true } | { ok: false; reason: VerifyFailure } {
  const { id, timestamp, signature } = input.headers;
  if (id === undefined || timestamp === undefined || signature === undefined) {
    return { ok: false, reason: "missing_headers" };
  }
  const ts = Number(timestamp);
  if (!Number.isSafeInteger(ts)) return { ok: false, reason: "missing_headers" };
  const tolerance = input.toleranceSeconds ?? DEFAULT_TOLERANCE_SECONDS;
  if (Math.abs(input.nowSeconds - ts) > tolerance) {
    return { ok: false, reason: "stale_timestamp" };
  }

  const expected = signPayload({
    messageId: id,
    timestampSeconds: ts,
    body: input.body,
    secrets: [input.secret],
  })["webhook-signature"].slice("v1,".length);

  const candidates = signature
    .split(" ")
    .filter((s) => s.startsWith("v1,"))
    .map((s) => s.slice("v1,".length));

  const expectedBuf = Buffer.from(expected, "base64");
  for (const candidate of candidates) {
    const candBuf = Buffer.from(candidate, "base64");
    if (candBuf.length === expectedBuf.length && timingSafeEqual(candBuf, expectedBuf)) {
      return { ok: true };
    }
  }
  return { ok: false, reason: "no_matching_signature" };
}
