/**
 * Four-tier deterministic screening risk levels defined for SwasthSetu.
 * SwasthSetu performs risk triage and referral guidance, never clinical diagnosis.
 */
export type ScreeningRiskLevel = "GREEN" | "AMBER" | "ORANGE" | "RED";

/**
 * Legacy three-tier risk enum currently stored in PostgreSQL `risk_level`.
 */
export type LegacyRiskLevel = "NORMAL" | "WARNING" | "CRITICAL";

export interface RiskLevelDescriptor {
  level: ScreeningRiskLevel;
  label: string;
  headline: string;
  defaultAction: string;
  requiresHumanReview: boolean;
  requiresImmediateReferral: boolean;
  severityOrder: 0 | 1 | 2 | 3;
}

export const SCREENING_RISK_DESCRIPTORS: Record<ScreeningRiskLevel, RiskLevelDescriptor> = {
  GREEN: {
    level: "GREEN",
    label: "GREEN — ROUTINE",
    headline: "No configured warning or emergency danger sign found.",
    defaultAction:
      "Continue routine screening and scheduled follow-up. Routine result does not guarantee absence of illness.",
    requiresHumanReview: false,
    requiresImmediateReferral: false,
    severityOrder: 0,
  },
  AMBER: {
    level: "AMBER",
    label: "AMBER — RECHECK / MONITOR",
    headline: "Isolated non-emergency concern, questionable quality, or mild follow-up sign.",
    defaultAction:
      "Recheck measurement under proper resting technique where safe, and follow the approved monitoring protocol.",
    requiresHumanReview: false,
    requiresImmediateReferral: false,
    severityOrder: 1,
  },
  ORANGE: {
    level: "ORANGE",
    label: "ORANGE — PROMPT CLINICAL REVIEW",
    headline: "Persistent abnormal measurement or concerning parameter combination.",
    defaultAction:
      "Contact the PHC medical officer promptly according to the approved clinical review pathway.",
    requiresHumanReview: true,
    requiresImmediateReferral: false,
    severityOrder: 2,
  },
  RED: {
    level: "RED",
    label: "RED — URGENT / EMERGENCY",
    headline: "Emergency danger sign or critical threshold detected.",
    defaultAction:
      "Initiate urgent referral immediately using the approved emergency protocol without delaying for repeat readings.",
    requiresHumanReview: true,
    requiresImmediateReferral: true,
    severityOrder: 3,
  },
};

export function mapScreeningRiskToLegacy(level: ScreeningRiskLevel): LegacyRiskLevel {
  switch (level) {
    case "GREEN":
      return "NORMAL";
    case "AMBER":
    case "ORANGE":
      return "WARNING";
    case "RED":
      return "CRITICAL";
  }
}

export function maxScreeningRiskLevel(
  a: ScreeningRiskLevel,
  b: ScreeningRiskLevel
): ScreeningRiskLevel {
  return SCREENING_RISK_DESCRIPTORS[a].severityOrder >=
    SCREENING_RISK_DESCRIPTORS[b].severityOrder
    ? a
    : b;
}
