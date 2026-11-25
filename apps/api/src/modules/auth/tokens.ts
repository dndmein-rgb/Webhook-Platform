import { createHash, randomBytes, randomUUID } from "node:crypto";
import { errors, importPKCS8, importSPKI, jwtVerify, SignJWT } from "jose";

const ISSUER = "whk-api";
const AUDIENCE = "whk-api";
export const ACCESS_TTL_SECONDS = 15 * 60;
export const REFRESH_TTL_DAYS = 30;

export interface JwtKeyConfig {
  kid: string;
  privateKeyPem: string;
  /** kid -> SPKI PEM. Keep the previous kid here for 15 min after rotating. */
  publicKeysPem: Readonly<Record<string, string>>;
}

export interface AccessTokenService {
  sign(userId: string): Promise<string>;
  verify(token: string): Promise<{ userId: string }>;
}

export async function createAccessTokenService(cfg: JwtKeyConfig): Promise<AccessTokenService> {
  const privateKey = await importPKCS8(cfg.privateKeyPem, "EdDSA");
  const publicKeys = new Map<string, Awaited<ReturnType<typeof importSPKI>>>();
  for (const [kid, pem] of Object.entries(cfg.publicKeysPem)) {
    publicKeys.set(kid, await importSPKI(pem, "EdDSA"));
  }

  return {
    sign: (userId) =>
      new SignJWT({})
        .setProtectedHeader({ alg: "EdDSA", kid: cfg.kid })
        .setSubject(userId)
        .setIssuer(ISSUER)
        .setAudience(AUDIENCE)
        .setIssuedAt()
        .setExpirationTime(`${String(ACCESS_TTL_SECONDS)}s`)
        .sign(privateKey),

    async verify(token) {
      const { payload } = await jwtVerify(
        token,
        (header) => {
          const key = header.kid === undefined ? undefined : publicKeys.get(header.kid);
          if (!key) throw new errors.JWKSNoMatchingKey(); // unknown/missing kid is rejected
          return key;
        },
        { algorithms: ["EdDSA"], issuer: ISSUER, audience: AUDIENCE }, // rejects alg:none
      );
      if (typeof payload.sub !== "string" || payload.sub.length === 0) {
        throw new errors.JWTInvalid("missing sub");
      }
      return { userId: payload.sub };
    },
  };
}

export function hashToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

export function newOpaqueToken(): { raw: string; hash: string } {
  const raw = randomBytes(32).toString("base64url");
  return { raw, hash: hashToken(raw) };
}

export function newFamilyId(): string {
  return randomUUID();
}

export function refreshExpiresAt(now: Date = new Date()): Date {
  return new Date(now.getTime() + REFRESH_TTL_DAYS * 86_400_000);
}
