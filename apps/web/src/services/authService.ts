import type { UserRole } from "@/types/domain";
import type {
  AuthErrorResult,
  AuthResult,
  LoginRequest,
  RoleNotificationItem,
} from "@/features/auth/types";

/**
 * Authentication service contract.
 * Implemented by mockAuthService in Phases 1–4 and replaced by HTTP adapter in Phase 5.
 */
export interface AuthService {
  login(request: LoginRequest): Promise<AuthResult | AuthErrorResult>;
  getNotificationsForRole(role: UserRole): Promise<RoleNotificationItem[]>;
}
