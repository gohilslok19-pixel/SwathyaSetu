/**
 * Repository & service abstraction layer.
 * UI components consume service interfaces rather than embedding mock fixtures directly.
 */
import { publicConfig } from "@/lib/env";
import type { AuthService } from "./authService";
import type { PortalService } from "./portalService";
import { HttpPortalService } from "./http/httpPortalService";
import { mockAuthService } from "./mock/mockAuthService";
import { mockPortalService } from "./mock/mockPortalService";

export type { AuthService } from "./authService";
export type { PortalService } from "./portalService";

/**
 * Returns the active AuthService implementation.
 */
export function getAuthService(): AuthService {
  return mockAuthService;
}

let httpPortalSingleton: HttpPortalService | null = null;

/**
 * Returns the active PortalService implementation (mock mode or singleton API adapter).
 */
export function getPortalService(): PortalService {
  if (publicConfig.dataMode === "api") {
    if (!httpPortalSingleton) {
      httpPortalSingleton = new HttpPortalService("/api/portal");
    }
    return httpPortalSingleton;
  }
  return mockPortalService;
}

/**
 * Clears any in-memory API response cache (e.g. on sign-out or role switch).
 */
export function clearPortalClientCache(): void {
  httpPortalSingleton?.clearCache();
}
