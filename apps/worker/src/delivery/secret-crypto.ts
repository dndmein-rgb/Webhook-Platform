import { createDecipheriv } from "node:crypto";

export interface KeyRing {
  readonly keys: ReadonlyMap<number, Buffer>;
}

const ALGORITHM = "aes-256-gcm";
const TAG_BYTES = 16;

export function decryptSecret(ring: KeyRing, token: string, aad: string): string {
  const parts = token.split(":");
  if (parts.length !== 5 || parts[0] !== "v1") throw new Error("malformed secret envelope");
  const [, keyIdStr, ivB64, tagB64, ctB64] = parts as [string, string, string, string, string];

  const key = ring.keys.get(Number(keyIdStr));
  if (!key) throw new Error(`unknown encryption key id ${keyIdStr}`);

  const decipher = createDecipheriv(ALGORITHM, key, Buffer.from(ivB64, "base64url"), {
    authTagLength: TAG_BYTES,
  });
  decipher.setAAD(Buffer.from(aad, "utf8"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(ctB64, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}

export function loadKeyRing(spec: string): KeyRing {
  const keys = new Map<number, Buffer>();
  for (const entry of spec
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)) {
    const sep = entry.indexOf(":");
    const id = Number(entry.slice(0, sep));
    const key = Buffer.from(entry.slice(sep + 1), "base64");
    if (!Number.isInteger(id) || key.length !== 32) throw new Error("invalid key ring entry");
    keys.set(id, key);
  }
  return { keys };
}
