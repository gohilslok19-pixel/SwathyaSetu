import type { AgeGroup } from "./age";
import type { ScreeningRiskLevel } from "./risk";

export type RuleStatus =
  | "DRAFT"
  | "PENDING_REVIEW"
  | "APPROVED"
  | "ACTIVE"
  | "DEPRECATED"
  | "DISABLED";

export type ThresholdReviewStatus =
  | "REFERENCE_ONLY"
  | "NEEDS_CLINICAL_REVIEW"
  | "APPROVED"
  | "ACTIVE";

export type PregnancyApplicability =
  | "ALL"
  | "PREGNANT_ONLY"
  | "POSTPARTUM_ONLY"
  | "PREGNANT_OR_POSTPARTUM"
  | "NON_PREGNANT_ONLY";

export type RuleOperator =
  | "LT"
  | "LTE"
  | "GT"
  | "GTE"
  | "EQ"
  | "BETWEEN"
  | "CONTAINS_SYMPTOM"
  | "MISSING_REQUIRED"
  | "COMPOUND_ALL"
  | "COMPOUND_ANY"
  | "CLINICAL_PROTOCOL_DELEGATION";

export type AgeBoundaryUnit = "DAYS" | "MONTHS" | "YEARS";

export interface ClinicalRuleCondition {
  parameter: string;
  operator: Exclude<RuleOperator, "COMPOUND_ALL" | "COMPOUND_ANY">;
  threshold?: number | string | [number, number] | null;
  unit?: string | null;
  note?: string;
}

export interface ClinicalRule {
  rule_id: string;
  rule_name: string;
  parameter: string;
  age_group: AgeGroup | "ALL";
  age_groups?: readonly AgeGroup[];
  age_min: number | null;
  age_max: number | null;
  age_unit?: AgeBoundaryUnit;
  pregnancy_applicability: PregnancyApplicability;
  operator: RuleOperator;
  threshold: number | string | [number, number] | null;
  unit: string | null;
  conditions?: readonly ClinicalRuleCondition[];
  severity: "INFO" | "LOW" | "MODERATE" | "HIGH" | "EMERGENCY";
  risk_level: ScreeningRiskLevel;
  reason: string;
  action: string;
  source_name: string;
  source_url: string;
  source_publication_date: string;
  guideline_version: string;
  clinical_reviewer: string | null;
  approval_date: string | null;
  effective_from: string | null;
  effective_until: string | null;
  rule_version: string;
  status: RuleStatus;
  threshold_review_status: ThresholdReviewStatus;
}

export interface ClinicalRuleSetVersion {
  ruleSetId: string;
  ruleVersion: string;
  name: string;
  description: string;
  status: RuleStatus;
  thresholdReviewStatus: ThresholdReviewStatus;
  guidelineVersion: string;
  clinicalReviewer: string | null;
  approvalDate: string | null;
  effectiveFrom: string | null;
  effectiveUntil: string | null;
  checksumSha256: string;
  rules: readonly ClinicalRule[];
  isSyntheticPlaceholder: boolean;
}

export interface ClinicalApprovalActor {
  userId: string;
  fullName: string;
  role: "DOCTOR" | "CLINICAL_REVIEWER" | "SUPERVISOR" | "ASHA_WORKER" | "SYSTEM_ADMIN";
  isAuthorizedClinicalReviewer: boolean;
  medicalRegistrationRef?: string;
}

export interface RuleFreshnessStatus {
  isStale: boolean;
  deviceRuleVersion: string;
  serverLatestVersion: string | null;
  warningMessage?: string;
  fallbackProcedure: string;
}
