/**
 * Repository & service abstraction layer.
 * UI components consume service interfaces rather than embedding mock fixtures directly.
 */
import type { AuthService } from "./authService";
import { mockAuthService } from "./mock/mockAuthService";

export type { AuthService } from "./authService";

/**
 * Returns the active AuthService implementation.
 * Phase 1 uses MockAuthService; Phase 5 will switch to HttpAuthService via configuration.
 */
export function getAuthService(): AuthService {
  return mockAuthService;
}
