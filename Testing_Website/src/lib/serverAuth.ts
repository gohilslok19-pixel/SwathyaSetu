import { cookies } from "next/headers";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/session";
import type { AuthSession } from "@/features/auth/types";

/**
 * Reads and verifies the HTTP-only session cookie on the server.
 * Always fails closed (returns null) if missing, tampered, or expired.
 */
export async function getServerSession(): Promise<AuthSession | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}
