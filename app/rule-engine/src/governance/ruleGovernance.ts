import crypto from "node:crypto";
import { RuleGovernanceError } from "../errors";
import type {
  ClinicalApprovalActor,
  ClinicalRule,
  ClinicalRuleSetVersion,
  RuleFreshnessStatus,
  RuleOperator,
  RuleStatus,
  ThresholdReviewStatus,
} from "../models/ruleGovernance";

const VALID_RULE_STATUSES: ReadonlySet<RuleStatus> = new Set([
  "DRAFT",
  "PENDING_REVIEW",
  "APPROVED",
  "ACTIVE",
  "DEPRECATED",
  "DISABLED",
]);

const VALID_THRESHOLD_STATUSES: ReadonlySet<ThresholdReviewStatus> = new Set([
  "REFERENCE_ONLY",
  "NEEDS_CLINICAL_REVIEW",
  "APPROVED",
  "ACTIVE",
]);

const VALID_OPERATORS: ReadonlySet<RuleOperator> = new Set([
  "LT",
  "LTE",
  "GT",
  "GTE",
  "EQ",
  "BETWEEN",
  "CONTAINS_SYMPTOM",
  "MISSING_REQUIRED",
  "COMPOUND_ALL",
  "COMPOUND_ANY",
  "CLINICAL_PROTOCOL_DELEGATION",
]);

const NUMERIC_OPERATORS: ReadonlySet<RuleOperator> = new Set([
  "LT",
  "LTE",
  "GT",
  "GTE",
  "EQ",
  "BETWEEN",
]);

function sortKeysRecursively(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortKeysRecursively);
  }
  if (value !== null && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(obj).sort()) {
      sorted[key] = sortKeysRecursively(obj[key]);
    }
    return sorted;
  }
  return value;
}

/**
 * Computes a deterministic SHA-256 digest of the clinical rule payload
 * so offline Android SQLite and backend caches detect tampering or drift.
 */
export function computeRuleSetChecksum(
  ruleSet: Omit<ClinicalRuleSetVersion, "checksumSha256"> & { checksumSha256?: string }
): string {
  const canonicalPayload = sortKeysRecursively({
    ruleSetId: ruleSet.ruleSetId,
    ruleVersion: ruleSet.ruleVersion,
    guidelineVersion: ruleSet.guidelineVersion,
    rules: ruleSet.rules,
  });
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(canonicalPayload), "utf8")
    .digest("hex");
}

function validateRule(rule: ClinicalRule, index: number): void {
  const prefix = `rules[${index}]`;
  if (!rule.rule_id.trim() || !rule.rule_name.trim()) {
    throw new RuleGovernanceError(
      "INVALID_RULE_DEFINITION_ERROR",
      `Rule at index ${index} must define non-empty rule_id and rule_name.`,
      { [prefix]: "Missing rule_id or rule_name." }
    );
  }

  if (!VALID_RULE_STATUSES.has(rule.status)) {
    throw new RuleGovernanceError(
      "INVALID_RULE_DEFINITION_ERROR",
      `Invalid rule status on ${rule.rule_id}.`,
      { [`${prefix}.status`]: `Unsupported status: ${rule.status}` }
    );
  }

  if (!VALID_THRESHOLD_STATUSES.has(rule.threshold_review_status)) {
    throw new RuleGovernanceError(
      "INVALID_RULE_DEFINITION_ERROR",
      `Invalid threshold_review_status on ${rule.rule_id}.`,
      { [`${prefix}.threshold_review_status`]: "Unsupported threshold review status." }
    );
  }

  if (!VALID_OPERATORS.has(rule.operator)) {
    throw new RuleGovernanceError(
      "INVALID_RULE_DEFINITION_ERROR",
      `Invalid operator on ${rule.rule_id}.`,
      { [`${prefix}.operator`]: `Unsupported operator: ${rule.operator}` }
    );
  }

  if (NUMERIC_OPERATORS.has(rule.operator) && (!rule.unit || rule.unit.trim() === "")) {
    throw new RuleGovernanceError(
      "INVALID_RULE_DEFINITION_ERROR",
      `Numeric rule ${rule.rule_id} must declare an explicit unit.`,
      { [`${prefix}.unit`]: "Explicit unit is required for numeric threshold rules." }
    );
  }

  if (
    rule.age_min !== null &&
    rule.age_max !== null &&
    rule.age_min > rule.age_max
  ) {
    throw new RuleGovernanceError(
      "INVALID_RULE_DEFINITION_ERROR",
      `Rule ${rule.rule_id} has age_min > age_max.`,
      { [`${prefix}.age_min`]: "age_min cannot exceed age_max." }
    );
  }

  if (!rule.reason.trim() || !rule.action.trim()) {
    throw new RuleGovernanceError(
      "INVALID_RULE_DEFINITION_ERROR",
      `Rule ${rule.rule_id} must include deterministic reason and action text.`,
      { [`${prefix}.reason`]: "Reason and action are mandatory." }
    );
  }

  if (!rule.source_name.trim() || !rule.source_url.trim()) {
    throw new RuleGovernanceError(
      "INVALID_RULE_DEFINITION_ERROR",
      `Rule ${rule.rule_id} must cite its source guideline.`,
      { [`${prefix}.source_name`]: "Source citation is required." }
    );
  }

  if (rule.status === "ACTIVE" || rule.status === "APPROVED") {
    if (!rule.clinical_reviewer || !rule.approval_date) {
      throw new RuleGovernanceError(
        "UNAPPROVED_RULE_SET_ERROR",
        `Rule ${rule.rule_id} is marked ${rule.status} without clinical_reviewer and approval_date.`,
        { [`${prefix}.clinical_reviewer`]: "Medical officer approval metadata missing." }
      );
    }
    if (
      rule.threshold_review_status === "REFERENCE_ONLY" ||
      rule.threshold_review_status === "NEEDS_CLINICAL_REVIEW"
    ) {
      throw new RuleGovernanceError(
        "UNAPPROVED_RULE_SET_ERROR",
        `Rule ${rule.rule_id} cannot be ${rule.status} while threshold_review_status is ${rule.threshold_review_status}.`,
        { [`${prefix}.threshold_review_status`]: "Clinical review approval is still pending." }
      );
    }
  }
}

export function validateRuleSetDefinition(ruleSet: ClinicalRuleSetVersion): void {
  if (!ruleSet.ruleSetId.trim() || !ruleSet.ruleVersion.trim()) {
    throw new RuleGovernanceError(
      "INVALID_RULE_DEFINITION_ERROR",
      "Rule set requires non-empty ruleSetId and ruleVersion."
    );
  }

  if (!Array.isArray(ruleSet.rules) || ruleSet.rules.length === 0) {
    throw new RuleGovernanceError(
      "INVALID_RULE_DEFINITION_ERROR",
      "Rule set must contain at least one rule definition."
    );
  }

  const seenIds = new Set<string>();
  ruleSet.rules.forEach((rule, index) => {
    if (seenIds.has(rule.rule_id)) {
      throw new RuleGovernanceError(
        "INVALID_RULE_DEFINITION_ERROR",
        `Duplicate rule_id detected: ${rule.rule_id}.`,
        { [`rules[${index}].rule_id`]: "Rule IDs must be unique within a version." }
      );
    }
    seenIds.add(rule.rule_id);
    validateRule(rule, index);
  });

  const computedChecksum = computeRuleSetChecksum(ruleSet);
  if (ruleSet.checksumSha256 !== computedChecksum) {
    throw new RuleGovernanceError(
      "INVALID_RULE_DEFINITION_ERROR",
      "Rule set checksumSha256 does not match rule payload.",
      { checksumSha256: "Checksum verification failed." }
    );
  }
}

export interface UsabilityCheckOptions {
  mode: "PRODUCTION_CLINICAL" | "SANDBOX_PREVIEW";
  evaluatedAtUtc?: string;
}

/**
 * Enforces that only clinician-approved, active, non-expired rule sets evaluate
 * real patient screenings. Unapproved or REFERENCE_ONLY rules are blocked in live mode.
 */
export function assertRuleSetUsableForScreening(
  ruleSet: ClinicalRuleSetVersion,
  options: UsabilityCheckOptions
): void {
  validateRuleSetDefinition(ruleSet);

  if (options.mode === "SANDBOX_PREVIEW") {
    return;
  }

  if (ruleSet.status !== "APPROVED" && ruleSet.status !== "ACTIVE") {
    throw new RuleGovernanceError(
      "UNAPPROVED_RULE_SET_ERROR",
      `Rule set ${ruleSet.ruleVersion} has status ${ruleSet.status} and cannot evaluate real patient records.`,
      { status: "Only APPROVED or ACTIVE rule sets may run clinically." }
    );
  }

  if (
    ruleSet.thresholdReviewStatus === "REFERENCE_ONLY" ||
    ruleSet.thresholdReviewStatus === "NEEDS_CLINICAL_REVIEW"
  ) {
    throw new RuleGovernanceError(
      "UNAPPROVED_RULE_SET_ERROR",
      `Rule set ${ruleSet.ruleVersion} threshold review status is ${ruleSet.thresholdReviewStatus}.`,
      { thresholdReviewStatus: "Qualified medical officer approval required before activation." }
    );
  }

  if (!ruleSet.clinicalReviewer || !ruleSet.approvalDate) {
    throw new RuleGovernanceError(
      "UNAPPROVED_RULE_SET_ERROR",
      "Active clinical rule set must carry clinicalReviewer and approvalDate."
    );
  }

  const evalMs = options.evaluatedAtUtc ? Date.parse(options.evaluatedAtUtc) : Date.now();
  if (ruleSet.effectiveFrom && Date.parse(ruleSet.effectiveFrom) > evalMs) {
    throw new RuleGovernanceError(
      "EXPIRED_RULE_SET_ERROR",
      `Rule set ${ruleSet.ruleVersion} is not effective until ${ruleSet.effectiveFrom}.`
    );
  }
  if (ruleSet.effectiveUntil && Date.parse(ruleSet.effectiveUntil) < evalMs) {
    throw new RuleGovernanceError(
      "EXPIRED_RULE_SET_ERROR",
      `Rule set ${ruleSet.ruleVersion} expired on ${ruleSet.effectiveUntil}.`
    );
  }
}

function assertAuthorizedReviewer(actor: ClinicalApprovalActor): void {
  const isClinicalRole = actor.role === "DOCTOR" || actor.role === "CLINICAL_REVIEWER";
  if (!isClinicalRole || !actor.isAuthorizedClinicalReviewer || !actor.fullName.trim()) {
    throw new RuleGovernanceError(
      "GOVERNANCE_AUTHORIZATION_ERROR",
      `Role ${actor.role} is not authorized to approve or activate clinical screening rules.`,
      { actor: "Qualified clinical reviewer authorization required." }
    );
  }
}

/**
 * Transitions a DRAFT / PENDING_REVIEW rule set to APPROVED after clinical sign-off.
 * Returns a new immutable rule set version preserving existing historical rulesets.
 */
export function approveRuleSet(
  ruleSet: ClinicalRuleSetVersion,
  reviewer: ClinicalApprovalActor,
  approvalDateUtc: string
): ClinicalRuleSetVersion {
  assertAuthorizedReviewer(reviewer);
  if (ruleSet.status !== "DRAFT" && ruleSet.status !== "PENDING_REVIEW") {
    throw new RuleGovernanceError(
      "INVALID_RULE_DEFINITION_ERROR",
      `Cannot approve rule set in status ${ruleSet.status}.`
    );
  }

  const updatedRules: ClinicalRule[] = ruleSet.rules.map((r) => ({
    ...r,
    clinical_reviewer: reviewer.fullName,
    approval_date: approvalDateUtc,
    status: "APPROVED",
    threshold_review_status: "APPROVED",
  }));

  const draft = {
    ...ruleSet,
    status: "APPROVED" as const,
    thresholdReviewStatus: "APPROVED" as const,
    clinicalReviewer: reviewer.fullName,
    approvalDate: approvalDateUtc,
    rules: updatedRules,
  };

  return {
    ...draft,
    checksumSha256: computeRuleSetChecksum(draft),
  };
}

/**
 * Activates an APPROVED rule set for live clinical screening within an effective date window.
 */
export function activateRuleSet(
  ruleSet: ClinicalRuleSetVersion,
  reviewer: ClinicalApprovalActor,
  effectiveFromUtc: string,
  effectiveUntilUtc: string | null = null
): ClinicalRuleSetVersion {
  assertAuthorizedReviewer(reviewer);
  if (ruleSet.status !== "APPROVED" || !ruleSet.clinicalReviewer || !ruleSet.approvalDate) {
    throw new RuleGovernanceError(
      "UNAPPROVED_RULE_SET_ERROR",
      "Only an APPROVED rule set with recorded clinical reviewer sign-off may be activated."
    );
  }

  const updatedRules: ClinicalRule[] = ruleSet.rules.map((r) => ({
    ...r,
    status: "ACTIVE",
    threshold_review_status: "ACTIVE",
    effective_from: effectiveFromUtc,
    effective_until: effectiveUntilUtc,
  }));

  const draft = {
    ...ruleSet,
    status: "ACTIVE" as const,
    thresholdReviewStatus: "ACTIVE" as const,
    effectiveFrom: effectiveFromUtc,
    effectiveUntil: effectiveUntilUtc,
    rules: updatedRules,
  };

  return {
    ...draft,
    checksumSha256: computeRuleSetChecksum(draft),
  };
}

export function checkDeviceRuleFreshness(params: {
  deviceRuleVersion: string;
  deviceChecksum: string;
  serverLatestVersion: string | null;
  serverLatestChecksum: string | null;
}): RuleFreshnessStatus {
  if (!params.serverLatestVersion || !params.serverLatestChecksum) {
    return {
      isStale: true,
      deviceRuleVersion: params.deviceRuleVersion,
      serverLatestVersion: null,
      warningMessage:
        "Rule update status cannot be confirmed while offline; using last verified local rule bundle.",
      fallbackProcedure:
        "Continue screening with local rules, keep emergency danger-sign referral active, and sync when connectivity returns.",
    };
  }

  const mismatch =
    params.deviceRuleVersion !== params.serverLatestVersion ||
    params.deviceChecksum !== params.serverLatestChecksum;

  if (mismatch) {
    return {
      isStale: true,
      deviceRuleVersion: params.deviceRuleVersion,
      serverLatestVersion: params.serverLatestVersion,
      warningMessage: `Device rule bundle (${params.deviceRuleVersion}) is older than approved server bundle (${params.serverLatestVersion}).`,
      fallbackProcedure:
        "Display stale-rule warning to ASHA worker, preserve rule version on all evaluations, and download approved update on sync.",
    };
  }

  return {
    isStale: false,
    deviceRuleVersion: params.deviceRuleVersion,
    serverLatestVersion: params.serverLatestVersion,
    fallbackProcedure: "Up to date with approved server rule bundle.",
  };
}
