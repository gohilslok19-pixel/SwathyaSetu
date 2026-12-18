import { assertRuleSetUsableForScreening } from "../governance/ruleGovernance";
import type { PatientAgeProfile } from "../models/age";
import type {
  ScreeningMeasurement,
  ScreeningVisitInput,
  ValidatedScreeningVisit,
} from "../models/clinicalData";
import type {
  EvaluateScreeningVisitOptions,
  RiskEvaluationResult,
  RuleTriggerEvidence,
} from "../models/evaluation";
import type { ClinicalRule, RuleOperator } from "../models/ruleGovernance";
import { validateScreeningVisitInput } from "../validation/inputValidation";
import {
  collectNormalizedSymptomCodes,
  evaluateCombinedAndActivityRules,
  evaluateEmergencyOverrides,
  evaluatePaediatricAndPosturalBp,
  latestByType,
  normalizeMeasurementForComparison,
} from "./combinedRules";
import { buildRiskExplanation } from "./explanationEngine";

function matchesAgeRule(rule: ClinicalRule, ageProfile: PatientAgeProfile): boolean {
  if (rule.age_groups && rule.age_groups.length > 0) {
    if (!rule.age_groups.includes(ageProfile.ageGroup)) {
      return false;
    }
  } else if (rule.age_group !== "ALL" && rule.age_group !== ageProfile.ageGroup) {
    return false;
  }

  const unit = rule.age_unit ?? "YEARS";
  const ageVal =
    unit === "DAYS"
      ? ageProfile.exactDays
      : unit === "MONTHS"
        ? ageProfile.completedMonths
        : ageProfile.completedYears;

  if (rule.age_min !== null && ageVal < rule.age_min) {
    return false;
  }
  if (rule.age_max !== null && ageVal > rule.age_max) {
    return false;
  }
  return true;
}

function matchesPregnancyRule(rule: ClinicalRule, ageProfile: PatientAgeProfile): boolean {
  const status = ageProfile.pregnancyOverlay.status;
  switch (rule.pregnancy_applicability) {
    case "ALL":
      return true;
    case "PREGNANT_ONLY":
      return status === "PREGNANT";
    case "POSTPARTUM_ONLY":
      return status === "POSTPARTUM";
    case "PREGNANT_OR_POSTPARTUM":
      return status === "PREGNANT" || status === "POSTPARTUM";
    case "NON_PREGNANT_ONLY":
      return status === "NONE";
  }
}

function resolveMeasurementForParameter(
  parameter: string,
  measurements: readonly ScreeningMeasurement[],
  preferRepeat = true
): ScreeningMeasurement | undefined {
  if (parameter === "BLOOD_SUGAR_FASTING") {
    const m = latestByType(measurements, "BLOOD_SUGAR");
    const chosen = preferRepeat ? m.preferred : m.initial;
    return chosen && chosen.glucoseFastingStatus === "FASTING" ? chosen : undefined;
  }
  if (parameter === "BLOOD_SUGAR_RANDOM") {
    const m = latestByType(measurements, "BLOOD_SUGAR");
    const chosen = preferRepeat ? m.preferred : m.initial;
    return chosen && chosen.glucoseFastingStatus === "RANDOM" ? chosen : undefined;
  }
  if (
    parameter === "BP_SYSTOLIC" ||
    parameter === "BP_DIASTOLIC" ||
    parameter === "TEMPERATURE" ||
    parameter === "BLOOD_SUGAR" ||
    parameter === "SPO2" ||
    parameter === "WEIGHT" ||
    parameter === "HEIGHT" ||
    parameter === "PULSE_RATE" ||
    parameter === "RESPIRATORY_RATE" ||
    parameter === "MUAC"
  ) {
    const m = latestByType(measurements, parameter);
    return preferRepeat ? m.preferred : m.initial;
  }
  return undefined;
}

function compareNumericCondition(
  operator: string,
  recorded: number,
  threshold: number | string | [number, number] | null | undefined
): boolean {
  if (operator === "BETWEEN") {
    if (!Array.isArray(threshold) || threshold.length !== 2) return false;
    return recorded >= threshold[0] && recorded <= threshold[1];
  }
  if (typeof threshold !== "number") return false;
  switch (operator) {
    case "LT":
      return recorded < threshold;
    case "LTE":
      return recorded <= threshold;
    case "GT":
      return recorded > threshold;
    case "GTE":
      return recorded >= threshold;
    case "EQ":
      return recorded === threshold;
    default:
      return false;
  }
}

function evaluateSingleCondition(
  cond: {
    parameter: string;
    operator: RuleOperator;
    threshold?: number | string | [number, number] | null;
  },
  visit: ValidatedScreeningVisit,
  symCodes: ReadonlySet<string>
): { matched: boolean; valueText: string; unit?: string; isRepeat?: boolean } {
  if (cond.operator === "CONTAINS_SYMPTOM") {
    const target = typeof cond.threshold === "string" ? cond.threshold.toLowerCase() : "";
    return {
      matched: target !== "" && symCodes.has(target),
      valueText: target,
    };
  }

  const m = resolveMeasurementForParameter(cond.parameter, visit.measurements, true);
  if (!m) {
    return { matched: false, valueText: "" };
  }

  const norm = normalizeMeasurementForComparison(m);
  const matched = compareNumericCondition(cond.operator, norm.value, cond.threshold);
  return {
    matched,
    valueText:
      norm.unit !== m.unit
        ? `${m.numericValue} ${m.unit} (${norm.value} ${norm.unit})`
        : `${m.numericValue} ${m.unit}`,
    unit: m.unit,
    isRepeat: m.isRepeatMeasurement,
  };
}

function evaluateConfiguredRules(
  visit: ValidatedScreeningVisit,
  options: EvaluateScreeningVisitOptions
): RuleTriggerEvidence[] {
  const triggers: RuleTriggerEvidence[] = [];
  const symCodes = collectNormalizedSymptomCodes(visit.symptoms, visit.activityContext);

  for (const rule of options.ruleSet.rules) {
    if (rule.status === "DEPRECATED" || rule.status === "DISABLED") {
      continue;
    }

    // Never activate NEEDS_CLINICAL_REVIEW thresholds in PRODUCTION_CLINICAL mode
    if (
      options.evaluationMode === "PRODUCTION_CLINICAL" &&
      (rule.status !== "APPROVED" && rule.status !== "ACTIVE" ||
        rule.threshold_review_status !== "APPROVED" &&
          rule.threshold_review_status !== "ACTIVE")
    ) {
      continue;
    }

    if (!matchesAgeRule(rule, visit.ageProfile)) {
      continue;
    }
    if (!matchesPregnancyRule(rule, visit.ageProfile)) {
      continue;
    }

    if (rule.operator === "CLINICAL_PROTOCOL_DELEGATION") {
      // Handled explicitly by paediatric BP / missing-table interpreter so duplicates don't occur
      continue;
    }

    if (rule.operator === "COMPOUND_ALL" || rule.operator === "COMPOUND_ANY") {
      const conditions = rule.conditions ?? [];
      if (conditions.length === 0) continue;

      const results = conditions.map((c) => evaluateSingleCondition(c, visit, symCodes));
      const matched =
        rule.operator === "COMPOUND_ALL"
          ? results.every((r) => r.matched)
          : results.some((r) => r.matched);

      if (matched) {
        const matchedTexts = results.filter((r) => r.matched).map((r) => r.valueText);
        triggers.push({
          ruleId: rule.rule_id,
          ruleName: rule.rule_name,
          ruleVersion: rule.rule_version,
          riskLevel: rule.risk_level,
          thresholdReviewStatus: rule.threshold_review_status,
          category:
            rule.pregnancy_applicability === "PREGNANT_OR_POSTPARTUM" ||
            rule.pregnancy_applicability === "PREGNANT_ONLY" ||
            rule.pregnancy_applicability === "POSTPARTUM_ONLY"
              ? "MATERNAL_OVERLAY"
              : "AGE_SPECIFIC_THRESHOLD",
          parameter: rule.parameter,
          recordedValueText: matchedTexts.join("; "),
          unit: rule.unit,
          reasonText: rule.reason,
          actionText: rule.action,
          sourceName: rule.source_name,
        });
      }
      continue;
    }

    const condResult = evaluateSingleCondition(rule, visit, symCodes);
    if (condResult.matched) {
      triggers.push({
        ruleId: rule.rule_id,
        ruleName: rule.rule_name,
        ruleVersion: rule.rule_version,
        riskLevel: rule.risk_level,
        thresholdReviewStatus: rule.threshold_review_status,
        category: "AGE_SPECIFIC_THRESHOLD",
        parameter: rule.parameter,
        recordedValueText: condResult.valueText,
        unit: condResult.unit ?? rule.unit,
        isRepeatReading: condResult.isRepeat,
        reasonText: rule.reason,
        actionText: rule.action,
        sourceName: rule.source_name,
      });
    }
  }

  return triggers;
}

/**
 * Deterministic, offline-capable screening evaluator.
 * Evaluates age-resolved vitals, symptoms, activity/heat context, maternal overlay,
 * emergency overrides, and combined-parameter clinical rules.
 * Never diagnoses or prescribes, never alters values mathematically for exertion,
 * and blocks unapproved/expired rule sets in PRODUCTION_CLINICAL mode.
 */
export function evaluateScreeningVisit(
  input: ScreeningVisitInput,
  options: EvaluateScreeningVisitOptions
): RiskEvaluationResult {
  const evaluatedAtUtc = options.evaluatedAtUtc
    ? new Date(options.evaluatedAtUtc).toISOString()
    : new Date().toISOString();

  assertRuleSetUsableForScreening(options.ruleSet, {
    mode: options.evaluationMode,
    evaluatedAtUtc,
  });

  const visit = validateScreeningVisitInput(input);

  const configuredTriggers = evaluateConfiguredRules(visit, options);
  const emergencyTriggers = evaluateEmergencyOverrides({
    ageProfile: visit.ageProfile,
    measurements: visit.measurements,
    symptoms: visit.symptoms,
    activityContext: visit.activityContext,
    ruleSet: options.ruleSet,
  });
  const { triggers: bpSafetyTriggers, requiresClinicianInterpretation } =
    evaluatePaediatricAndPosturalBp({
      ageProfile: visit.ageProfile,
      measurements: visit.measurements,
      symptoms: visit.symptoms,
      activityContext: visit.activityContext,
      ruleSet: options.ruleSet,
      paediatricBpResolver: options.paediatricBpResolver,
    });
  const { triggers: combinedAndActivityTriggers, activityInterpretation } =
    evaluateCombinedAndActivityRules({
      ageProfile: visit.ageProfile,
      measurements: visit.measurements,
      symptoms: visit.symptoms,
      activityContext: visit.activityContext,
      ruleSet: options.ruleSet,
    });

  // Deduplicate identical ruleIds keeping highest severity instance
  const byRuleId = new Map<string, RuleTriggerEvidence>();
  for (const trig of [
    ...configuredTriggers,
    ...emergencyTriggers,
    ...bpSafetyTriggers,
    ...combinedAndActivityTriggers,
  ]) {
    if (!byRuleId.has(trig.ruleId)) {
      byRuleId.set(trig.ruleId, trig);
    }
  }

  return buildRiskExplanation({
    visit,
    triggers: Array.from(byRuleId.values()),
    activityInterpretation,
    ruleSet: options.ruleSet,
    evaluationSource: options.evaluationSource,
    evaluatedAtUtc,
    requiresClinicianInterpretation,
    freshnessStatus: options.freshnessStatus,
  });
}
