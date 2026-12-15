import type { UserRole } from "@/types/domain";
import type { Permission } from "./types";

const ROLE_PERMISSIONS: Record<UserRole, ReadonlySet<Permission>> = {
  DOCTOR: new Set<Permission>([
    "doctor:overview:read",
    "doctor:triage:read",
    "doctor:patient:read",
    "doctor:referral:write",
    "doctor:advice:write",
    "doctor:watchlist:read",
    "doctor:outbreak:read",
    "doctor:reports:read",
    "notifications:read",
    "profile:read",
  ]),
  SUPERVISOR: new Set<Permission>([
    "supervisor:overview:read",
    "supervisor:village:read",
    "supervisor:asha:read",
    "supervisor:assignment:write",
    "supervisor:task:write",
    "supervisor:coverage:read",
    "supervisor:users:manage",
    "supervisor:advisory:write",
    "notifications:read",
    "profile:read",
  ]),
};

/**
 * Checks whether a given role holds a specific permission.
 * Fails closed for undefined or unrecognized roles.
 */
export function hasPermission(role: UserRole | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  const granted = ROLE_PERMISSIONS[role];
  if (!granted) return false;
  return granted.has(permission);
}

/**
 * Returns all permissions granted to a role (immutable array).
 */
export function getPermissionsForRole(role: UserRole | null | undefined): Permission[] {
  if (!role) return [];
  const granted = ROLE_PERMISSIONS[role];
  return granted ? Array.from(granted) : [];
}

/**
 * Returns the canonical home route for an authenticated role.
 */
export function getDefaultRouteForRole(role: UserRole): "/doctor" | "/supervisor" {
  return role === "DOCTOR" ? "/doctor" : "/supervisor";
}

/**
 * Verifies whether an authenticated role is permitted to access a route path.
 * Used by both middleware/layouts and UI navigation guards (backend must also enforce in Phase 5).
 */
export function canAccessPath(role: UserRole | null | undefined, pathname: string): boolean {
  if (!role) return false;

  if (pathname === "/doctor" || pathname.startsWith("/doctor/")) {
    return role === "DOCTOR";
  }

  if (pathname === "/supervisor" || pathname.startsWith("/supervisor/")) {
    return role === "SUPERVISOR";
  }

  return false;
}
