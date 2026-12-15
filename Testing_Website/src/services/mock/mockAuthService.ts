import { getDefaultRouteForRole } from "@/features/auth/permissions";
import type {
  AuthErrorResult,
  AuthResult,
  LoginRequest,
  RoleNotificationItem,
} from "@/features/auth/types";
import type { AuthService } from "@/services/authService";
import type { UserRole } from "@/types/domain";
import { MOCK_DEMO_USERS, MOCK_ROLE_NOTIFICATIONS } from "./authFixtures";

/**
 * DEVELOPMENT-ONLY MOCK AUTHENTICATION SERVICE.
 *
 * Security notice:
 * - This implementation validates against synthetic dev fixtures and is NOT production security.
 * - Role is strictly derived from the matched user record and never accepted from client input.
 * - In Phase 5, this adapter will be replaced by an HTTP call to the Node.js/Express auth module.
 */
export class MockAuthService implements AuthService {
  async login(request: LoginRequest): Promise<AuthResult | AuthErrorResult> {
    const identifier = request.identifier.trim().toLowerCase();
    const password = request.password;

    if (!identifier || !password) {
      return {
        ok: false,
        code: "VALIDATION_ERROR",
        message: "Please enter both username or email and password.",
      };
    }

    const matched = MOCK_DEMO_USERS.find(
      (entry) =>
        entry.user.email.toLowerCase() === identifier ||
        entry.user.username.toLowerCase() === identifier
    );

    if (!matched || matched.devPassword !== password) {
      return {
        ok: false,
        code: "INVALID_CREDENTIALS",
        message: "Invalid username/email or password.",
      };
    }

    return {
      ok: true,
      user: matched.user,
      redirectTo: getDefaultRouteForRole(matched.user.role),
    };
  }

  async getNotificationsForRole(role: UserRole): Promise<RoleNotificationItem[]> {
    return MOCK_ROLE_NOTIFICATIONS.filter((item) => item.roleScope === role);
  }
}

export const mockAuthService: AuthService = new MockAuthService();
