import type { AuthSession, AuthUser } from "@/features/auth/types";

export const SESSION_COOKIE_NAME = "swasthsetu_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 8; // 8 hours

const DEV_ONLY_SESSION_SECRET = "swasthsetu-dev-only-session-secret-not-for-production";

function getSessionSecret(): string | null {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (process.env.NODE_ENV === "production") {
    // Fail closed in production if SESSION_SECRET is missing or too weak.
    return null;
  }
  return DEV_ONLY_SESSION_SECRET;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i] ?? 0);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(value: string): Uint8Array<ArrayBuffer> | null {
  try {
    const padded = value.replace(/-/g, "+").replace(/_/g, "/");
    const padLength = (4 - (padded.length % 4)) % 4;
    const base64 = padded + "=".repeat(padLength);
    const binary = atob(base64);
    const bytes = new Uint8Array(new ArrayBuffer(binary.length));
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

/**
 * Signs an authenticated session into an HMAC-SHA256 token suitable for an HTTP-only cookie.
 */
export async function signSessionToken(
  user: AuthUser,
  nowMs: number = Date.now()
): Promise<string> {
  const secret = getSessionSecret();
  if (!secret) {
    throw new Error("SESSION_SECRET must be configured in production.");
  }

  const session: AuthSession = {
    user,
    issuedAt: nowMs,
    expiresAt: nowMs + SESSION_TTL_SECONDS * 1000,
  };

  const encoder = new TextEncoder();
  const payloadBytes = encoder.encode(JSON.stringify(session));
  const payloadB64 = toBase64Url(payloadBytes);

  const key = await importHmacKey(secret);
  const signatureBuffer = await crypto.subtle.sign("HMAC", key, encoder.encode(payloadB64));
  const signatureB64 = toBase64Url(new Uint8Array(signatureBuffer));

  return `${payloadB64}.${signatureB64}`;
}

/**
 * Verifies signature integrity, payload structure, and expiration of a session token.
 * Fails closed and returns null on any mismatch or corruption.
 */
export async function verifySessionToken(
  token: string | undefined | null,
  nowMs: number = Date.now()
): Promise<AuthSession | null> {
  if (!token || typeof token !== "string") return null;

  const secret = getSessionSecret();
  if (!secret) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [payloadB64, signatureB64] = parts;
  if (!payloadB64 || !signatureB64) return null;

  const signatureBytes = fromBase64Url(signatureB64);
  if (!signatureBytes) return null;

  try {
    const encoder = new TextEncoder();
    const key = await importHmacKey(secret);
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      signatureBytes,
      encoder.encode(payloadB64)
    );
    if (!valid) return null;

    const payloadBytes = fromBase64Url(payloadB64);
    if (!payloadBytes) return null;

    const parsed = JSON.parse(new TextDecoder().decode(payloadBytes)) as Partial<AuthSession>;
    if (
      !parsed.user ||
      typeof parsed.expiresAt !== "number" ||
      typeof parsed.issuedAt !== "number"
    ) {
      return null;
    }

    if (parsed.expiresAt <= nowMs) {
      return null;
    }

    if (parsed.user.role !== "DOCTOR" && parsed.user.role !== "SUPERVISOR") {
      return null;
    }

    return parsed as AuthSession;
  } catch {
    return null;
  }
}
