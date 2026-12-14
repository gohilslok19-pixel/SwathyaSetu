import type { UserRole } from "@/types/domain";

/**
 * Granular permissions mapped strictly to server-verified roles.
 * Never trust permissions supplied by client payloads.
 */
export type Permission =
  | "doctor:overview:read"
  | "doctor:triage:read"
  | "doctor:patient:read"
  | "doctor:referral:write"
  | "doctor:advice:write"
  | "doctor:watchlist:read"
  | "doctor:outbreak:read"
  | "doctor:reports:read"
  | "supervisor:overview:read"
  | "supervisor:village:read"
  | "supervisor:asha:read"
  | "supervisor:assignment:write"
  | "supervisor:task:write"
  | "supervisor:coverage:read"
  | "supervisor:users:manage"
  | "supervisor:advisory:write"
  | "notifications:read"
  | "profile:read";

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  fullName: string;
  role: UserRole;
  title: string;
  facilityName: string;
  scopeLabel: string;
  isDemoUser: boolean;
}

export interface AuthSession {
  user: AuthUser;
  issuedAt: number;
  expiresAt: number;
}

export interface LoginRequest {
  identifier: string;
  password: string;
}

export interface AuthResult {
  ok: true;
  user: AuthUser;
  redirectTo: string;
}

export interface AuthErrorResult {
  ok: false;
  code: "INVALID_CREDENTIALS" | "VALIDATION_ERROR" | "UNAUTHORIZED";
  message: string;
}

export interface RoleNotificationItem {
  id: string;
  roleScope: UserRole;
  title: string;
  description: string;
  category: "SYSTEM" | "SYNC" | "WORKFLOW";
  createdAt: string;
  read: boolean;
}
