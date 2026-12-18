import crypto from "node:crypto";
import type { UserRole } from "@swasthsetu/data-layer";

const SCRYPT_KEYLEN = 64;

/**
 * Hashes a password or PIN using Node's built-in scrypt with a 16-byte random salt.
 */
export function hashSecret(secret: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(secret, salt, SCRYPT_KEYLEN).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

/**
 * Constant-time password/PIN verification against a stored scrypt hash.
 */
export function verifySecret(secret: string, storedHash: string | null | undefined): boolean {
  if (!storedHash || !secret) return false;
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") {
    return false;
  }
  const [, salt, hexDigest] = parts;
  if (!salt || !hexDigest) return false;

  try {
    const expected = Buffer.from(hexDigest, "hex");
    const actual = crypto.scryptSync(secret, salt, expected.length);
    if (expected.length !== actual.length) return false;
    return crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

export interface SignedTokenClaims {
  sub: string;
  jti: string;
  roles: UserRole[];
  phcIds: string[];
  villageIds: string[];
  organizationId?: string;
  surface: "WEB" | "ANDROID";
  iat: number;
  exp: number;
}

function toBase64Url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

/**
 * Signs an HMAC-SHA256 JWT without third-party dependencies.
 */
export function signAccessToken(
  payload: Omit<SignedTokenClaims, "jti" | "iat" | "exp">,
  secret: string,
  ttlSeconds: number,
  nowEpochSeconds: number = Math.floor(Date.now() / 1000)
): { token: string; claims: SignedTokenClaims } {
  const header = toBase64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const claims: SignedTokenClaims = {
    ...payload,
    jti: crypto.randomUUID(),
    iat: nowEpochSeconds,
    exp: nowEpochSeconds + ttlSeconds,
  };
  const body = toBase64Url(JSON.stringify(claims));
  const signingInput = `${header}.${body}`;
  const signature = crypto.createHmac("sha256", secret).update(signingInput).digest("base64url");
  return {
    token: `${signingInput}.${signature}`,
    claims,
  };
}

/**
 * Verifies HS256 JWT signature, structure, and expiration. Fails closed on any anomaly.
 */
export function verifyAccessToken(
  token: string | undefined | null,
  secret: string,
  nowEpochSeconds: number = Math.floor(Date.now() / 1000)
): SignedTokenClaims | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const [headerB64, bodyB64, sigB64] = parts;
  if (!headerB64 || !bodyB64 || !sigB64) return null;

  try {
    const expectedSig = crypto
      .createHmac("sha256", secret)
      .update(`${headerB64}.${bodyB64}`)
      .digest();
    const actualSig = Buffer.from(sigB64, "base64url");
    if (expectedSig.length !== actualSig.length) return null;
    if (!crypto.timingSafeEqual(expectedSig, actualSig)) return null;

    const header = JSON.parse(Buffer.from(headerB64, "base64url").toString("utf8")) as {
      alg?: string;
    };
    if (header.alg !== "HS256") return null;

    const claims = JSON.parse(
      Buffer.from(bodyB64, "base64url").toString("utf8")
    ) as Partial<SignedTokenClaims>;

    if (
      typeof claims.sub !== "string" ||
      typeof claims.jti !== "string" ||
      !Array.isArray(claims.roles) ||
      typeof claims.exp !== "number" ||
      claims.exp <= nowEpochSeconds
    ) {
      return null;
    }

    return claims as SignedTokenClaims;
  } catch {
    return null;
  }
}
