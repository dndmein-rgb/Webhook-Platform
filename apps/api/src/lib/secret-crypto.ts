import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * AES-256-GCM envelope with versioned keys.
 * Wire format: v1:<keyId>:<iv>:<tag>:<ciphertext>   (all parts base64url)
 * The AAD binds a ciphertext to its owner, so a row copied to another endpoint fails to decrypt.
 * Production upgrade path: replace the keyring with KMS envelope encryption; the format stays.
 */

const ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;
const TAG_BYTES = 16;
const KEY_BYTES = 32;

export interface KeyRing {
  readonly activeKeyId: number;
  readonly keys: ReadonlyMap<number, Buffer>;
}

/** Spec format: "1:<base64 key>,2:<base64 key>" */
export function parseKeyRing(spec: string, activeKeyId: number): KeyRing {
  const keys = new Map<number, Buffer>();
  for (const entry of spec
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0)) {
    const sep = entry.indexOf(":");
    if (sep < 1) throw new Error("SECRET_ENCRYPTION_KEYS entries must look like <id>:<base64>");
    const id = Number(entry.slice(0, sep));
    if (!Number.isInteger(id) || id < 1) throw new Error(`Invalid key id "${entry.slice(0, sep)}"`);
    if (keys.has(id)) {
      throw new Error(`Duplicate key id ${String(id)}`);
    }

    const key = Buffer.from(entry.slice(sep + 1), "base64");

    if (key.length !== KEY_BYTES) {
      throw new Error(`Key ${String(id)} must decode to ${String(KEY_BYTES)} bytes`);
    }

    keys.set(id, key);
  }
  if (!keys.has(activeKeyId)) {
    throw new Error("SECRET_ENCRYPTION_ACTIVE_KEY_ID is not present in SECRET_ENCRYPTION_KEYS");
  }
  return { activeKeyId, keys };
}

export function encryptSecret(ring: KeyRing, plaintext: string, aad: string): string {
  const key = ring.keys.get(ring.activeKeyId);
  if (!key) throw new Error("Active encryption key missing");

  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv, { authTagLength: TAG_BYTES });
  cipher.setAAD(Buffer.from(aad, "utf8"));
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return [
    "v1",
    String(ring.activeKeyId),
    iv.toString("base64url"),
    tag.toString("base64url"),
    ciphertext.toString("base64url"),
  ].join(":");
}

export function decryptSecret(ring: KeyRing, token: string, aad: string): string {
  const parts = token.split(":");
  if (parts.length !== 5 || parts[0] !== "v1") throw new Error("Malformed secret envelope");
  const [, keyIdStr, ivB64, tagB64, ctB64] = parts as [string, string, string, string, string];

  const key = ring.keys.get(Number(keyIdStr));
  if (!key) throw new Error(`Unknown encryption key id ${keyIdStr}`);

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

/** Standard Webhooks style: whsec_ + 32 random bytes. Shown once, never stored in plaintext. */
export function generateSigningSecret(): string {
  return `whsec_${randomBytes(32).toString("base64")}`;
}
