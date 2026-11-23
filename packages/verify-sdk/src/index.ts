import { createHmac, timingSafeEqual } from "node:crypto";

export interface VerifyHeaders {
  "webhook-id"?: string | undefined;
  "webhook-timestamp"?: string | undefined;
  "webhook-signature"?: string | undefined;
}

export interface VerifyOptions {
  /** Maximum allowed clock skew in seconds. Default: 300. */
  toleranceSeconds?: number;
  /** Override for tests. Defaults to the current time. */
  now?: () => Date;
}

export class WebhookVerificationError extends Error {
  constructor(
    readonly reason:
      "missing_headers" | "stale_timestamp" | "invalid_secret" | "no_matching_signature",
  ) {
    super(`webhook verification failed: ${reason}`);
    this.name = "WebhookVerificationError";
  }
}

const PREFIX = "whsec_";

/**
 * Throws WebhookVerificationError on failure. Returns the parsed body on success.
 * `body` must be the raw request body string, byte-for-byte as received.
 */
export function verify(
  body: string,
  headers: VerifyHeaders,
  secret: string,
  options: VerifyOptions = {},
): void {
  const id = headers["webhook-id"];
  const timestamp = headers["webhook-timestamp"];
  const signature = headers["webhook-signature"];
  if (!id || !timestamp || !signature) {
    throw new WebhookVerificationError("missing_headers");
  }

  if (!secret.startsWith(PREFIX)) throw new WebhookVerificationError("invalid_secret");
  const key = Buffer.from(secret.slice(PREFIX.length), "base64");

  const ts = Number(timestamp);
  if (!Number.isSafeInteger(ts)) throw new WebhookVerificationError("missing_headers");

  const nowSeconds = Math.floor((options.now?.() ?? new Date()).getTime() / 1000);
  const tolerance = options.toleranceSeconds ?? 300;
  if (Math.abs(nowSeconds - ts) > tolerance) {
    throw new WebhookVerificationError("stale_timestamp");
  }

  const expected = createHmac("sha256", key).update(`${id}.${timestamp}.${body}`, "utf8").digest();

  for (const part of signature.split(" ")) {
    if (!part.startsWith("v1,")) continue;
    const candidate = Buffer.from(part.slice(3), "base64");
    if (candidate.length === expected.length && timingSafeEqual(candidate, expected)) {
      return;
    }
  }
  throw new WebhookVerificationError("no_matching_signature");
}
