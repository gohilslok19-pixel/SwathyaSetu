import {
  SCREENING_RISK_DESCRIPTORS,
  mapScreeningRiskToLegacy,
  maxScreeningRiskLevel,
  type ScreeningRiskLevel,
} from "../models/risk";
import type {
  ActivityContextInterpretation,
  EvaluatedMeasurementEvidence,
  EvaluationEvidenceBundle,
  EvaluationSource,
  RiskEvaluationResult,
  RuleTriggerEvidence,
} from "../models/evaluation";
import type { ValidatedScreeningVisit } from "../models/clinicalData";
import type { ClinicalRuleSetVersion, RuleFreshnessStatus } from "../models/ruleGovernance";
import { convertGlucoseToMgDl, convertTemperatureToCelsius } from "../validation/inputValidation";

const SCREENING_DISCLAIMER =
  "Screening and referral-support result only; not a clinical diagnosis or prescription. Clinical decisions belong to qualified medical professionals.";

function buildMeasurementEvidence(
  visit: ValidatedScreeningVisit
): EvaluatedMeasurementEvidence[] {
  return visit.measurements.map((m) => {
    const contextNotes: string[] = [];
    if (m.isRepeatMeasurement) {
      contextNotes.push("repeat reading");
    } else {
      contextNotes.push("original reading");
    }
    if (m.temperatureMethod) contextNotes.push(`method: ${m.temperatureMethod}`);
    if (m.bpPosture) contextNotes.push(`posture: ${m.bpPosture}`);
    if (m.glucoseFastingStatus) contextNotes.push(`glucose state: ${m.glucoseFastingStatus}`);
    if (m.respiratoryChildState) contextNotes.push(`child state: ${m.respiratoryChildState}`);
    if (m.pulseRhythm) contextNotes.push(`rhythm: ${m.pulseRhythm}`);

    let normalizedValueText: string | undefined;
    if (m.measurementType === "TEMPERATURE" && m.unit === "degF") {
      normalizedValueText = `${convertTemperatureToCelsius(m.numericValue, "degF")} degC`;
    } else if (m.measurementType === "BLOOD_SUGAR" && m.unit === "mmol/L") {
      normalizedValueText = `${convertGlucoseToMgDl(m.numericValue, "mmol/L")} mg/dL`;
    }

    return {
      measurementId: m.measurementId,
      measurementType: m.measurementType,
      recordedValue: m.numericValue,
      recordedUnit: m.unit,
      normalizedValueText,
      isRepeatMeasurement: m.isRepeatMeasurement,
      measuredAtUtc: m.measuredAtUtc,
      contextNotes,
    };
  });
}

function formatAgeSummary(visit: ValidatedScreeningVisit): string {
  const p = visit.ageProfile;
  const ageText =
    p.completedYears >= 2
      ? `${p.completedYears} years`
      : p.exactDays < 60
        ? `${p.exactDays} days`
        : `${p.completedMonths} months`;
  const est = p.isEstimated ? " (estimated)" : "";
  const overlay = p.pregnancyOverlay.applicable
    ? ` [${p.pregnancyOverlay.overlayCode}]`
    : "";
  return `${ageText}${est} — ${p.ageGroupDisplayName} (${p.ageRangeLabel})${overlay}`;
}

/**
 * Generates deterministic, template-based clinical triage explanations without
 * using free-form AI generation or diagnostic phrasing.
 */
export function buildRiskExplanation(params: {
  visit: ValidatedScreeningVisit;
  triggers: readonly RuleTriggerEvidence[];
  activityInterpretation: ActivityContextInterpretation;
  ruleSet: ClinicalRuleSetVersion;
  evaluationSource: EvaluationSource;
  evaluatedAtUtc: string;
  requiresClinicianInterpretation: boolean;
  freshnessStatus?: RuleFreshnessStatus;
}): RiskEvaluationResult {
  let highestRisk: ScreeningRiskLevel = "GREEN";
  for (const trig of params.triggers) {
    highestRisk = maxScreeningRiskLevel(highestRisk, trig.riskLevel);
  }

  const descriptor = SCREENING_RISK_DESCRIPTORS[highestRisk];
  const sortedTriggers = [...params.triggers].sort(
    (a, b) =>
      SCREENING_RISK_DESCRIPTORS[b.riskLevel].severityOrder -
      SCREENING_RISK_DESCRIPTORS[a.riskLevel].severityOrder
  );

  const topTrigger = sortedTriggers[0];
  const primaryReason = topTrigger ? topTrigger.reasonText : descriptor.headline;
  const requiredNextAction = topTrigger ? topTrigger.actionText : descriptor.defaultAction;

  const containsUnapprovedReferenceRules =
    params.ruleSet.status !== "ACTIVE" ||
    sortedTriggers.some(
      (t) =>
        t.thresholdReviewStatus === "REFERENCE_ONLY" ||
        t.thresholdReviewStatus === "NEEDS_CLINICAL_REVIEW"
    );

  const evidence: EvaluationEvidenceBundle = {
    ageGroup: params.visit.ageProfile.ageGroup,
    ageGroupDisplayName: params.visit.ageProfile.ageGroupDisplayName,
    ageSummaryText: formatAgeSummary(params.visit),
    ageEstimated: params.visit.ageProfile.isEstimated,
    ageUncertaintyWarning: params.visit.ageProfile.uncertainty.warningText,
    pregnancyOverlayApplied: params.visit.ageProfile.pregnancyOverlay.applicable,
    measurementsUsed: buildMeasurementEvidence(params.visit),
    symptomsUsed: params.visit.symptoms,
    activityContext: params.visit.activityContext,
    activityInterpretation: params.activityInterpretation,
    ruleIds: Array.from(new Set(sortedTriggers.map((t) => t.ruleId))),
    ruleVersion: params.ruleSet.ruleVersion,
    ruleSetChecksum: params.ruleSet.checksumSha256,
  };

  return {
    visitClientEventUuid: params.visit.visitClientEventUuid,
    riskLevel: highestRisk,
    legacyRiskLevel: mapScreeningRiskToLegacy(highestRisk),
    riskLabel: descriptor.label,
    primaryReason,
    requiredNextAction,
    reasons: sortedTriggers,
    evidence,
    requiresHumanReview:
      descriptor.requiresHumanReview || params.requiresClinicianInterpretation,
    requiresClinicianInterpretation: params.requiresClinicianInterpretation,
    containsUnapprovedReferenceRules,
    evaluationSource: params.evaluationSource,
    evaluatedAtUtc: params.evaluatedAtUtc,
    staleRuleWarning: params.freshnessStatus,
    diagnosisDisclaimer: SCREENING_DISCLAIMER,
  };
}
