import type { AuthUser, RoleNotificationItem } from "../../features/auth/types";

/**
 * DEVELOPMENT-ONLY SYNTHETIC DEMO USERS.
 * Never use in production. Passwords and credentials exist solely for local Phase 1–4 mock flows.
 */
export interface MockUserRecord {
  user: AuthUser;
  /** Plaintext only in dev-only mock fixture; production Phase 5+ uses hashed credentials in PostgreSQL. */
  devPassword: string;
}

export const MOCK_DEMO_USERS: readonly MockUserRecord[] = [
  {
    user: {
      id: "00000000-0000-4000-8000-000000000101",
      username: "dr.meera",
      email: "doctor@swasthsetu.demo",
      fullName: "Dr. Meera Kulkarni",
      role: "DOCTOR",
      title: "PHC Medical Officer",
      facilityName: "PHC Chandrapur North (Synthetic)",
      scopeLabel: "Assigned PHC Clinical Scope",
      isDemoUser: true,
    },
    devPassword: "DemoDoctor#2026",
  },
  {
    user: {
      id: "00000000-0000-4000-8000-000000000201",
      username: "sup.rajesh",
      email: "supervisor@swasthsetu.demo",
      fullName: "Rajesh Deshmukh",
      role: "SUPERVISOR",
      title: "Block / ANM Supervisor",
      facilityName: "Chandrapur Block Health Office (Synthetic)",
      scopeLabel: "Block Operational Aggregates",
      isDemoUser: true,
    },
    devPassword: "DemoSupervisor#2026",
  },
];

/**
 * Phase 1 synthetic notifications scoped strictly by role.
 * Contains no real patient identifiers or clinical claims.
 */
export const MOCK_ROLE_NOTIFICATIONS: readonly RoleNotificationItem[] = [
  {
    id: "notif-doc-1",
    roleScope: "DOCTOR",
    title: "Phase 1 Doctor Shell Active",
    description:
      "Clinical triage queues, patient profiles, and referral workflows will be connected in Phase 2.",
    category: "SYSTEM",
    createdAt: "2026-12-14T09:00:00.000Z",
    read: false,
  },
  {
    id: "notif-doc-2",
    roleScope: "DOCTOR",
    title: "Sync Visibility Ready",
    description:
      "Incoming ASHA screening alerts will distinguish locally detected vs server-synced status.",
    category: "SYNC",
    createdAt: "2026-12-14T08:30:00.000Z",
    read: true,
  },
  {
    id: "notif-sup-1",
    roleScope: "SUPERVISOR",
    title: "Phase 1 Supervisor Shell Active",
    description:
      "Village monitoring, ASHA sync tracking, and doctor camp assignment will be enabled in Phase 3.",
    category: "SYSTEM",
    createdAt: "2026-12-14T09:15:00.000Z",
    read: false,
  },
  {
    id: "notif-sup-2",
    roleScope: "SUPERVISOR",
    title: "Aggregate Privacy Guardrail Active",
    description:
      "Supervisor operational views default to village and worker aggregates without patient clinical profiles.",
    category: "WORKFLOW",
    createdAt: "2026-12-14T08:45:00.000Z",
    read: true,
  },
];
