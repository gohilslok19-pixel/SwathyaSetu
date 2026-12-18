import type { AgeGroup, PatientAgeProfile } from "./age";
import type {
  ActivityContext,
  MeasurementType,
  MeasurementUnit,
  ScreeningSymptom,
} from "./clinicalData";
import type { LegacyRiskLevel, ScreeningRiskLevel } from "./risk";
import type {
  ClinicalRuleSetVersion,
  RuleFreshnessStatus,
  ThresholdReviewStatus,
} from "./ruleGovernance";

export type EvaluationSource = "LOCAL_DEVICE" | "SERVER";

export interface RuleTriggerEvidence {
  ruleId: string;
  ruleName: string;
  ruleVersion: string;
  riskLevel: ScreeningRiskLevel;
  thresholdReviewStatus: ThresholdReviewStatus;
  category:
    | "AGE_SPECIFIC_THRESHOLD"
    | "EMERGENCY_OVERRIDE"
    | "COMBINED_PARAMETER"
    | "MATERNAL_OVERLAY"
    | "ACTIVITY_AND_HEAT"
    | "DATA_QUALITY_OR_DELEGATION";
  parameter: string;
  recordedValueText: string;
  unit?: string | null;
  isRepeatReading?: boolean;
  reasonText: string;
  actionText: string;
  sourceName: string;
}

export interface ActivityContextInterpretation {
  activityAffectedInterpretation: boolean;
  postActivityUnrestedBpDetected: boolean;
  heatIllnessPatternDetected: boolean;
  feverPreservedDespiteActivity: boolean;
  explanationText: string;
}

export interface EvaluatedMeasurementEvidence {
  measurementId?: string;
  measurementType: MeasurementType;
  recordedValue: number;
  recordedUnit: MeasurementUnit;
  normalizedValueText?: string;
  isRepeatMeasurement: boolean;
  measuredAtUtc: string;
  contextNotes: string[];
}

export interface EvaluationEvidenceBundle {
  ageGroup: AgeGroup;
  ageGroupDisplayName: string;
  ageSummaryText: string;
  ageEstimated: boolean;
  ageUncertaintyWarning?: string;
  pregnancyOverlayApplied: boolean;
  measurementsUsed: EvaluatedMeasurementEvidence[];
  symptomsUsed: ScreeningSymptom[];
  activityContext: ActivityContext;
  activityInterpretation: ActivityContextInterpretation;
  ruleIds: string[];
  ruleVersion: string;
  ruleSetChecksum: string;
}

export interface RiskEvaluationResult {
  visitClientEventUuid: string;
  riskLevel: ScreeningRiskLevel;
  legacyRiskLevel: LegacyRiskLevel;
  riskLabel: string;
  primaryReason: string;
  requiredNextAction: string;
  reasons: RuleTriggerEvidence[];
  evidence: EvaluationEvidenceBundle;
  requiresHumanReview: boolean;
  requiresClinicianInterpretation: boolean;
  containsUnapprovedReferenceRules: boolean;
  evaluationSource: EvaluationSource;
  evaluatedAtUtc: string;
  staleRuleWarning?: RuleFreshnessStatus;
  diagnosisDisclaimer: string;
}

/**
 * Optional clinician-approved paediatric BP lookup callback/table interface.
 * When absent or missing height percentile for age 5–17, the engine explicitly
 * returns "Paediatric BP requires clinician interpretation." without guessing.
 */
export interface PaediatricBpLookupInput {
  exactYears: number;
  sex: PatientAgeProfile["sex"];
  heightCm?: number;
  systolicMmHg: number;
  diastolicMmHg?: number;
}

export interface PaediatricBpLookupResult {
  interpreted: boolean;
  riskLevel?: ScreeningRiskLevel;
  reasonText: string;
  actionText: string;
}

export type PaediatricBpReferenceResolver = (
  input: PaediatricBpLookupInput
) => PaediatricBpLookupResult;

export interface EvaluateScreeningVisitOptions {
  ruleSet: ClinicalRuleSetVersion;
  evaluationMode: "PRODUCTION_CLINICAL" | "SANDBOX_PREVIEW";
  evaluationSource: EvaluationSource;
  evaluatedAtUtc?: string;
  freshnessStatus?: RuleFreshnessStatus;
  paediatricBpResolver?: PaediatricBpReferenceResolver;
}
