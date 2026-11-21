import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

const HEAD = "whk_live_";
const PREFIX_RE = /^[0-9a-f]{8}$/;
const SECRET_RE = /^[A-Za-z0-9_-]{43}$/; // 32 bytes, base64url, no padding

const sha256 = (s: string): Buffer => createHash("sha256").update(s).digest();

export function generateApiKey(): { full: string; prefix: string; secretHash: string } {
  const prefix = randomBytes(4).toString("hex");
  const secret = randomBytes(32).toString("base64url");
  return { full: `${HEAD}${prefix}_${secret}`, prefix, secretHash: sha256(secret).toString("hex") };
}

/** Fixed offsets, NOT split("_"): base64url secrets contain underscores. */
export function parseApiKey(raw: string): { prefix: string; secret: string } | null {
  if (!raw.startsWith(HEAD)) return null;
  const rest = raw.slice(HEAD.length);
  const prefix = rest.slice(0, 8);
  const secret = rest.slice(9);
  if (rest[8] !== "_" || !PREFIX_RE.test(prefix) || !SECRET_RE.test(secret)) return null;
  return { prefix, secret };
}

export function verifySecret(storedHashHex: string, presentedSecret: string): boolean {
  const stored = Buffer.from(storedHashHex, "hex");
  const presented = sha256(presentedSecret);
  return stored.length === presented.length && timingSafeEqual(stored, presented);
}
