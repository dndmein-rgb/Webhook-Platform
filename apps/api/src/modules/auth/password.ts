import { randomBytes } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";

// Default algorithm is Argon2id. Assert hash.startsWith("$argon2id$") in a unit test.
const OPTS = { memoryCost: 19456, timeCost: 2, parallelism: 1, outputLen: 32 } as const;

export function hashPassword(password: string): Promise<string> {
  return hash(password, OPTS);
}

export async function verifyPassword(hashed: string, password: string): Promise<boolean> {
  try {
    return await verify(hashed, password);
  } catch {
    return false; // malformed hash must not turn into a 500 (or a timing signal)
  }
}

// Real hash with real params, computed once, so "no such user" costs the same as "wrong password".
let dummy: Promise<string> | undefined;
export function getDummyHash(): Promise<string> {
  dummy ??= hashPassword(randomBytes(16).toString("hex"));
  return dummy;
}
