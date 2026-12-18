/**
 * Core shared domain primitives for SwasthSetu.
 * Strictly typed according to rules.md and design.md.
 */

export type UserRole = "DOCTOR" | "SUPERVISOR";

export type RiskLevel = "NORMAL" | "WARNING" | "CRITICAL";

export type ScreeningRiskLevel = "GREEN" | "AMBER" | "ORANGE" | "RED";

export type SyncStatus = "LOCAL_ONLY" | "PENDING_SYNC" | "SYNCED" | "SYNC_FAILED";

export type ReferralStatus = "NEW" | "REVIEWED" | "REFERRED" | "TREATED";

export type AssignmentStatus = "PENDING" | "ASSIGNED" | "IN_PROGRESS" | "COMPLETED";

export type DataSourceMode = "mock" | "api";

export interface RiskEvaluationSummary {
  level: RiskLevel;
  ruleVersion: string;
  reasons: string[];
  evaluatedAt: string;
}
