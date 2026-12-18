import type { PatientAgeProfile } from "../models/age";
import type { ActivityContext, ScreeningMeasurement, ScreeningSymptom } from "../models/clinicalData";
import type {
  ActivityContextInterpretation,
  PaediatricBpReferenceResolver,
  RuleTriggerEvidence,
} from "../models/evaluation";
import type { ClinicalRuleSetVersion } from "../models/ruleGovernance";
import {
  convertGlucoseToMgDl,
  convertTemperatureToCelsius,
} from "../validation/inputValidation";

const EMERGENCY_SYMPTOM_CODES: ReadonlySet<string> = new Set([
  "convulsions",
  "seizures",
  "severe_breathing_difficulty",
  "breathing_difficulty",
  "cyanosis",
  "altered_consciousness",
  "unconscious",
  "lethargy_unconscious",
  "chest_pain",
  "severe_chest_pain",
  "fainting",
  "syncope",
  "confusion_or_collapse",
  "severe_chest_indrawing",
  "chest_indrawing",
]);

const CLASSIC_DIABETES_SYMPTOMS: ReadonlySet<string> = new Set([
  "excessive_thirst",
  "polydipsia",
  "frequent_urination",
  "polyuria",
  "unexplained_weight_loss",
  "blurred_vision",
  "weakness",
]);

const HEAT_EXHAUSTION_ACTIVITY_SYMPTOMS: ReadonlySet<string> = new Set([
  "DIZZINESS",
  "HEADACHE",
  "WEAKNESS",
  "MUSCLE_CRAMPS",
  "EXCESSIVE_SWEATING",
  "NAUSEA_VOMITING",
  "BREATHLESSNESS",
]);

const OLDER_ADULT_FALL_OR_POSTURAL_SYMPTOMS: ReadonlySet<string> = new Set([
  "dizziness",
  "standing_dizziness",
  "orthostatic_dizziness",
  "fainting",
  "recent_fall",
  "recent_falls",
  "weakness",
]);

export function latestByType(
  measurements: readonly ScreeningMeasurement[],
  type: ScreeningMeasurement["measurementType"]
): { initial?: ScreeningMeasurement; repeat?: ScreeningMeasurement; preferred?: ScreeningMeasurement } {
  const matching = measurements
    .filter((m) => m.measurementType === type)
    .sort((a, b) => Date.parse(a.measuredAtUtc) - Date.parse(b.measuredAtUtc));
  const initial = matching.find((m) => !m.isRepeatMeasurement) ?? matching[0];
  const repeats = matching.filter((m) => m.isRepeatMeasurement);
  const repeat = repeats[repeats.length - 1] ?? (matching.length > 1 ? matching[matching.length - 1] : undefined);
  return {
    initial,
    repeat,
    preferred: repeat ?? initial,
  };
}

export function normalizeMeasurementForComparison(m: ScreeningMeasurement): {
  value: number;
  unit: string;
} {
  if (m.measurementType === "TEMPERATURE") {
    return {
      value: convertTemperatureToCelsius(m.numericValue, m.unit as "degC" | "degF"),
      unit: "degC",
    };
  }
  if (m.measurementType === "BLOOD_SUGAR") {
    return {
      value: convertGlucoseToMgDl(m.numericValue, m.unit as "mg/dL" | "mmol/L"),
      unit: "mg/dL",
    };
  }
  return { value: m.numericValue, unit: m.unit };
}

export function collectNormalizedSymptomCodes(
  symptoms: readonly ScreeningSymptom[],
  activityContext: ActivityContext
): Set<string> {
  const set = new Set<string>();
  for (const s of symptoms) {
    set.add(s.symptomCode.trim().toLowerCase());
  }
  for (const a of activityContext.symptoms_during_activity) {
    set.add(a.trim().toLowerCase());
  }
  return set;
}

export function evaluateEmergencyOverrides(params: {
  ageProfile: PatientAgeProfile;
  measurements: readonly ScreeningMeasurement[];
  symptoms: readonly ScreeningSymptom[];
  activityContext: ActivityContext;
  ruleSet: ClinicalRuleSetVersion;
}): RuleTriggerEvidence[] {
  const triggers: RuleTriggerEvidence[] = [];
  const symCodes = collectNormalizedSymptomCodes(params.symptoms, params.activityContext);

  const dangerTags = params.symptoms
    .filter(
      (s) =>
        s.severity === "DANGER_SIGN" ||
        EMERGENCY_SYMPTOM_CODES.has(s.symptomCode.trim().toLowerCase())
    )
    .map((s) => s.symptomLabel);

  const activityEmergencies = params.activityContext.symptoms_during_activity.filter(
    (code) => code === "CHEST_PAIN" || code === "CONFUSION_OR_COLLAPSE" || code === "BREATHLESSNESS"
  );

  if (dangerTags.length > 0 || activityEmergencies.includes("CONFUSION_OR_COLLAPSE") || activityEmergencies.includes("CHEST_PAIN")) {
    const combinedLabels = [
      ...dangerTags,
      ...activityEmergencies.map((c) => c.toLowerCase().replace(/_/g, " ")),
    ];
    triggers.push({
      ruleId: "EMERGENCY_DANGER_SIGN_OVERRIDE",
      ruleName: "Emergency symptom override",
      ruleVersion: params.ruleSet.ruleVersion,
      riskLevel: "RED",
      thresholdReviewStatus: params.ruleSet.thresholdReviewStatus,
      category: "EMERGENCY_OVERRIDE",
      parameter: "SYMPTOM",
      recordedValueText: Array.from(new Set(combinedLabels)).join(", "),
      reasonText:
        "Emergency clinical danger sign reported; a single approved danger sign overrides reassuring vital readings.",
      actionText:
        "Initiate urgent referral immediately using the approved emergency protocol without delaying for repeat measurements.",
      sourceName: "NHM IMNCI / WHO Emergency Triage Protocol",
    });
  }

  // Low systolic BP with fainting / confusion / poor circulation symptoms overrides review wait
  const sys = latestByType(params.measurements, "BP_SYSTOLIC").preferred;
  if (
    sys &&
    sys.numericValue < 90 &&
    params.ageProfile.completedYears >= 18 &&
    (symCodes.has("fainting") ||
      symCodes.has("syncope") ||
      symCodes.has("confusion_or_collapse") ||
      symCodes.has("dizziness") ||
      symCodes.has("weakness"))
  ) {
    triggers.push({
      ruleId: "COMBO_HYPOTENSION_WITH_PERFUSION_SYMPTOMS",
      ruleName: "Low systolic BP with fainting/weakness",
      ruleVersion: params.ruleSet.ruleVersion,
      riskLevel: "RED",
      thresholdReviewStatus: params.ruleSet.thresholdReviewStatus,
      category: "EMERGENCY_OVERRIDE",
      parameter: "BP_SYSTOLIC",
      recordedValueText: `${sys.numericValue} ${sys.unit}`,
      unit: sys.unit,
      isRepeatReading: sys.isRepeatMeasurement,
      reasonText:
        "Systolic BP < 90 mmHg accompanied by fainting, dizziness, confusion, or weakness indicates possible hemodynamic instability.",
      actionText:
        "Initiate urgent medical referral immediately; do not delay referral for repeat screening.",
      sourceName: "SwasthSetu Emergency Clinical Escalation Pathway",
    });
  }

  return triggers;
}

export function evaluatePaediatricAndPosturalBp(params: {
  ageProfile: PatientAgeProfile;
  measurements: readonly ScreeningMeasurement[];
  symptoms: readonly ScreeningSymptom[];
  activityContext: ActivityContext;
  ruleSet: ClinicalRuleSetVersion;
  paediatricBpResolver?: PaediatricBpReferenceResolver;
}): { triggers: RuleTriggerEvidence[]; requiresClinicianInterpretation: boolean } {
  const triggers: RuleTriggerEvidence[] = [];
  let requiresClinicianInterpretation = false;

  const sysInfo = latestByType(params.measurements, "BP_SYSTOLIC");
  const diaInfo = latestByType(params.measurements, "BP_DIASTOLIC");
  const heightInfo = latestByType(params.measurements, "HEIGHT");

  // 1. Paediatric & Adolescent BP (5–17 years): NEVER apply adult limits
  if (
    (params.ageProfile.ageGroup === "CHILD" || params.ageProfile.ageGroup === "ADOLESCENT") &&
    (sysInfo.preferred || diaInfo.preferred)
  ) {
    const bpText = `${sysInfo.preferred?.numericValue ?? "--"}/${diaInfo.preferred?.numericValue ?? "--"} mmHg`;
    if (params.paediatricBpResolver && sysInfo.preferred && heightInfo.preferred) {
      const lookup = params.paediatricBpResolver({
        exactYears: params.ageProfile.completedYears,
        sex: params.ageProfile.sex,
        heightCm: heightInfo.preferred.numericValue,
        systolicMmHg: sysInfo.preferred.numericValue,
        diastolicMmHg: diaInfo.preferred?.numericValue,
      });
      if (lookup.interpreted && lookup.riskLevel) {
        triggers.push({
          ruleId: "PAEDIATRIC_BP_PERCENTILE_TABLE",
          ruleName: "Paediatric BP percentile evaluation",
          ruleVersion: params.ruleSet.ruleVersion,
          riskLevel: lookup.riskLevel,
          thresholdReviewStatus: params.ruleSet.thresholdReviewStatus,
          category: "AGE_SPECIFIC_THRESHOLD",
          parameter: "BP_SYSTOLIC",
          recordedValueText: bpText,
          unit: "mmHg",
          reasonText: lookup.reasonText,
          actionText: lookup.actionText,
          sourceName: "Approved Paediatric BP Percentile Reference",
        });
      } else {
        requiresClinicianInterpretation = true;
        triggers.push({
          ruleId: "PAEDIATRIC_BP_NEEDS_INTERPRETATION",
          ruleName: "Paediatric BP clinician interpretation required",
          ruleVersion: params.ruleSet.ruleVersion,
          riskLevel: "AMBER",
          thresholdReviewStatus: "NEEDS_CLINICAL_REVIEW",
          category: "DATA_QUALITY_OR_DELEGATION",
          parameter: "BP_SYSTOLIC",
          recordedValueText: bpText,
          unit: "mmHg",
          reasonText: lookup.reasonText || "Paediatric BP requires clinician interpretation.",
          actionText: lookup.actionText || "Refer BP reading with age, sex, and height to PHC clinician.",
          sourceName: "SwasthSetu Paediatric BP Safety Guard",
        });
      }
    } else {
      requiresClinicianInterpretation = true;
      triggers.push({
        ruleId: "PAEDIATRIC_BP_NEEDS_INTERPRETATION",
        ruleName: "Paediatric BP clinician interpretation required",
        ruleVersion: params.ruleSet.ruleVersion,
        riskLevel: "AMBER",
        thresholdReviewStatus: "NEEDS_CLINICAL_REVIEW",
        category: "DATA_QUALITY_OR_DELEGATION",
        parameter: "BP_SYSTOLIC",
        recordedValueText: bpText,
        unit: "mmHg",
        reasonText:
          "Paediatric BP requires clinician interpretation. Validated age, sex, and height-percentile reference table is unavailable or height is missing.",
        actionText:
          "Do not apply adult BP cut-offs; submit age, sex, height, and recorded BP for PHC clinician interpretation.",
        sourceName: "SwasthSetu Paediatric BP Safety Guard",
      });
    }
  }

  // 2. Older adults (65+): Postural BP and fall-risk workflow
  if (params.ageProfile.ageGroup === "OLDER_ADULT") {
    const symCodes = collectNormalizedSymptomCodes(params.symptoms, params.activityContext);
    const hasPosturalOrFallSymptoms = Array.from(symCodes).some((s) =>
      OLDER_ADULT_FALL_OR_POSTURAL_SYMPTOMS.has(s)
    );
    const sittingOrLying = params.measurements.find(
      (m) =>
        m.measurementType === "BP_SYSTOLIC" &&
        (m.bpPosture === "SITTING" || m.bpPosture === "LYING")
    );
    const standing = params.measurements.find(
      (m) => m.measurementType === "BP_SYSTOLIC" && m.bpPosture === "STANDING"
    );

    if (sittingOrLying && standing) {
      const drop = sittingOrLying.numericValue - standing.numericValue;
      if (drop > 0 && hasPosturalOrFallSymptoms) {
        triggers.push({
          ruleId: "OLDER_ADULT_POSTURAL_SYMPTOMATIC_DROP",
          ruleName: "Older adult symptomatic postural BP drop",
          ruleVersion: params.ruleSet.ruleVersion,
          riskLevel: "ORANGE",
          thresholdReviewStatus: params.ruleSet.thresholdReviewStatus,
          category: "COMBINED_PARAMETER",
          parameter: "BP_POSTURAL",
          recordedValueText: `${sittingOrLying.bpPosture} ${sittingOrLying.numericValue} -> STANDING ${standing.numericValue} mmHg (drop ${drop} mmHg)`,
          unit: "mmHg",
          reasonText:
            "Postural systolic blood pressure drop observed between lying/sitting and standing alongside dizziness, fainting, weakness, or recent fall context.",
          actionText:
            "Prompt clinical evaluation by PHC doctor for postural hypotension, hydration, and medication review.",
          sourceName: "SwasthSetu Older Adult Screening Protocol",
        });
      }
    } else if (hasPosturalOrFallSymptoms) {
      triggers.push({
        ruleId: "OLDER_ADULT_FALL_POSTURAL_MONITOR",
        ruleName: "Older adult dizziness/fall screening review",
        ruleVersion: params.ruleSet.ruleVersion,
        riskLevel: "AMBER",
        thresholdReviewStatus: params.ruleSet.thresholdReviewStatus,
        category: "ACTIVITY_AND_HEAT",
        parameter: "SYMPTOM",
        recordedValueText: "Dizziness / recent fall / weakness reported",
        reasonText:
          "Older adult (65+) reported dizziness, weakness, or fall risk; postural BP check and clinician review indicated if trained staff/protocol available.",
        actionText:
          "Assess standing dizziness safely and arrange PHC clinical review for fall, hydration, and medication context.",
        sourceName: "SwasthSetu Older Adult Screening Protocol",
      });
    }
  }

  return { triggers, requiresClinicianInterpretation };
}

export function evaluateCombinedAndActivityRules(params: {
  ageProfile: PatientAgeProfile;
  measurements: readonly ScreeningMeasurement[];
  symptoms: readonly ScreeningSymptom[];
  activityContext: ActivityContext;
  ruleSet: ClinicalRuleSetVersion;
}): {
  triggers: RuleTriggerEvidence[];
  activityInterpretation: ActivityContextInterpretation;
} {
  const triggers: RuleTriggerEvidence[] = [];
  const symCodes = collectNormalizedSymptomCodes(params.symptoms, params.activityContext);

  const tempInfo = latestByType(params.measurements, "TEMPERATURE");
  const rrInfo = latestByType(params.measurements, "RESPIRATORY_RATE");
  const spo2Info = latestByType(params.measurements, "SPO2");
  const sysInfo = latestByType(params.measurements, "BP_SYSTOLIC");
  const diaInfo = latestByType(params.measurements, "BP_DIASTOLIC");
  const sugarInfo = latestByType(params.measurements, "BLOOD_SUGAR");

  const tempC = tempInfo.preferred
    ? convertTemperatureToCelsius(
        tempInfo.preferred.numericValue,
        tempInfo.preferred.unit as "degC" | "degF"
      )
    : undefined;

  // 1. Respiratory combined concern (fast RR + SpO2 90–93 / chest indrawing / breathing difficulty)
  const rrVal = rrInfo.preferred?.numericValue;
  const spo2Val = spo2Info.preferred?.numericValue;
  const hasUnder5FastRr =
    (params.ageProfile.ageGroup === "INFANT" && rrVal !== undefined && rrVal >= 50) ||
    (params.ageProfile.ageGroup === "TODDLER_PRESCHOOL" && rrVal !== undefined && rrVal >= 40);

  if (
    hasUnder5FastRr &&
    spo2Val !== undefined &&
    spo2Val >= 90 &&
    spo2Val <= 93
  ) {
    triggers.push({
      ruleId: "COMBO_RESPIRATORY_FAST_RR_AND_BORDERLINE_SPO2",
      ruleName: "Combined respiratory concern (fast RR + SpO2 90–93%)",
      ruleVersion: params.ruleSet.ruleVersion,
      riskLevel: "ORANGE",
      thresholdReviewStatus: params.ruleSet.thresholdReviewStatus,
      category: "COMBINED_PARAMETER",
      parameter: "RESPIRATORY_COMPOUND",
      recordedValueText: `RR ${rrVal} breaths/min, SpO2 ${spo2Val}%`,
      reasonText:
        "Respiratory rate is above the approved age-specific threshold and oxygen saturation (90–93%) requires prompt clinical review.",
      actionText: "Contact the PHC medical officer promptly according to the approved IMNCI referral pathway.",
      sourceName: "NHM IMNCI 2023 / WHO IMCI",
    });
  }

  // Calm-state warning if infant/toddler RR counted while crying/active or < 1 min
  if (
    (params.ageProfile.ageGroup === "INFANT" || params.ageProfile.ageGroup === "TODDLER_PRESCHOOL") &&
    rrInfo.preferred &&
    (rrInfo.preferred.respiratoryCountedFullMinute === false ||
      rrInfo.preferred.respiratoryChildState === "CRYING" ||
      rrInfo.preferred.respiratoryChildState === "ACTIVE")
  ) {
    triggers.push({
      ruleId: "CHILD_RR_CALM_RECHECK_NEEDED",
      ruleName: "Respiratory rate counted while child not calm or under 1 minute",
      ruleVersion: params.ruleSet.ruleVersion,
      riskLevel: "AMBER",
      thresholdReviewStatus: params.ruleSet.thresholdReviewStatus,
      category: "DATA_QUALITY_OR_DELEGATION",
      parameter: "RESPIRATORY_RATE",
      recordedValueText: `${rrInfo.preferred.numericValue} breaths/min (state: ${rrInfo.preferred.respiratoryChildState ?? "UNKNOWN"})`,
      unit: "breaths/min",
      reasonText:
        "IMNCI guidelines require counting respiratory rate for one full minute while the child is calm.",
      actionText:
        "Recount respiratory rate for one full minute when calm; do not delay urgent referral if any danger sign is present.",
      sourceName: "NHM India IMNCI Medical Officer Chart Booklet 2023",
    });
  }

  // 2. Fever + infection combined concern
  if (
    tempC !== undefined &&
    tempC >= 38.0 &&
    (symCodes.has("weakness") ||
      symCodes.has("cough") ||
      hasUnder5FastRr ||
      params.symptoms.some((s) => (s.durationDays ?? 0) >= 3))
  ) {
    triggers.push({
      ruleId: "COMBO_FEVER_WITH_SYSTEMIC_OR_RESPIRATORY_SIGNS",
      ruleName: "Combined fever and systemic/respiratory concern",
      ruleVersion: params.ruleSet.ruleVersion,
      riskLevel: "ORANGE",
      thresholdReviewStatus: params.ruleSet.thresholdReviewStatus,
      category: "COMBINED_PARAMETER",
      parameter: "TEMPERATURE",
      recordedValueText: `${tempInfo.preferred?.numericValue} ${tempInfo.preferred?.unit} (${tempC} degC)`,
      unit: tempInfo.preferred?.unit,
      reasonText:
        "Fever >= 38.0°C combined with prolonged duration, weakness, cough, or fast breathing requires prompt clinical review.",
      actionText: "Arrange prompt PHC clinical evaluation.",
      sourceName: "WHO IMCI / NHM Fever Screening",
    });
  }

  // 3. Pregnancy / Postpartum escalation on non-critical adult elevated BP
  if (
    params.ageProfile.pregnancyOverlay.applicable &&
    ((sysInfo.preferred && sysInfo.preferred.numericValue >= 140) ||
      (diaInfo.preferred && diaInfo.preferred.numericValue >= 90))
  ) {
    triggers.push({
      ruleId: "MATERNAL_ELEVATED_BP_ESCALATION",
      ruleName: "Elevated BP during pregnancy/postpartum",
      ruleVersion: params.ruleSet.ruleVersion,
      riskLevel: "ORANGE",
      thresholdReviewStatus: params.ruleSet.thresholdReviewStatus,
      category: "MATERNAL_OVERLAY",
      parameter: "BP_COMPOUND",
      recordedValueText: `${sysInfo.preferred?.numericValue ?? "--"}/${diaInfo.preferred?.numericValue ?? "--"} mmHg`,
      unit: "mmHg",
      reasonText:
        "Elevated blood pressure during pregnancy or postpartum requires priority obstetric medical officer review.",
      actionText:
        "Contact the PHC medical officer promptly and check for maternal danger signs (headache, blurred vision, swelling, reduced fetal movement).",
      sourceName: "NHM Maternal Health Screening Guidance",
    });
  }

  // 4. Glucose concern: unknown fasting status vs classic diabetes symptoms
  if (sugarInfo.preferred) {
    const sugarMgDl = convertGlucoseToMgDl(
      sugarInfo.preferred.numericValue,
      sugarInfo.preferred.unit as "mg/dL" | "mmol/L"
    );
    const fastingStatus = sugarInfo.preferred.glucoseFastingStatus ?? "UNKNOWN";
    const hasClassicSymptoms = Array.from(symCodes).some((c) => CLASSIC_DIABETES_SYMPTOMS.has(c));

    if (fastingStatus === "UNKNOWN") {
      triggers.push({
        ruleId: "GLUCOSE_UNKNOWN_FASTING_STATUS",
        ruleName: "Blood glucose recorded with unknown fasting status",
        ruleVersion: params.ruleSet.ruleVersion,
        riskLevel: sugarMgDl >= 200 ? "ORANGE" : "AMBER",
        thresholdReviewStatus: params.ruleSet.thresholdReviewStatus,
        category: "COMBINED_PARAMETER",
        parameter: "BLOOD_SUGAR",
        recordedValueText: `${sugarInfo.preferred.numericValue} ${sugarInfo.preferred.unit} (${sugarMgDl} mg/dL, fasting: UNKNOWN)`,
        unit: sugarInfo.preferred.unit,
        reasonText:
          "Blood glucose measurement has unknown fasting/meal timing status; ICMR screening thresholds differ for fasting (>= 126 mg/dL) vs random (>= 200 mg/dL with symptoms).",
        actionText:
          "Record time since last meal and arrange structured fasting/random confirmatory testing under ICMR guidance.",
        sourceName: "ICMR Type 2 Diabetes Guidelines 2018",
      });
    } else if (fastingStatus === "RANDOM" && sugarMgDl >= 200 && hasClassicSymptoms) {
      triggers.push({
        ruleId: "COMBO_GLUCOSE_RANDOM_200_WITH_SYMPTOMS",
        ruleName: "Elevated random glucose >= 200 mg/dL with classic symptoms",
        ruleVersion: params.ruleSet.ruleVersion,
        riskLevel: "ORANGE",
        thresholdReviewStatus: params.ruleSet.thresholdReviewStatus,
        category: "COMBINED_PARAMETER",
        parameter: "BLOOD_SUGAR",
        recordedValueText: `${sugarInfo.preferred.numericValue} ${sugarInfo.preferred.unit} (${sugarMgDl} mg/dL)`,
        unit: sugarInfo.preferred.unit,
        reasonText:
          "Random glucose >= 200 mg/dL alongside classic hyperglycaemia symptoms meets ICMR confirmatory referral criterion (single reading is not diagnostic).",
        actionText: "Refer to PHC medical officer for confirmatory testing.",
        sourceName: "ICMR Type 2 Diabetes Guidelines 2018",
      });
    }
  }

  // 5. Activity & Heat Context Engine (never compensates numerically, never relaxes fever)
  const act = params.activityContext;
  const activeOutdoorWork =
    act.recent_activity !== "RESTING" &&
    (act.recent_heat_exposure === "PROLONGED" || act.recent_heat_exposure === "EXTREME");
  const hasHeatExhaustionSymptoms = act.symptoms_during_activity.some((s) =>
    HEAT_EXHAUSTION_ACTIVITY_SYMPTOMS.has(s)
  );
  const hasConfusionOrCollapse = act.symptoms_during_activity.includes("CONFUSION_OR_COLLAPSE");

  let heatIllnessPatternDetected = false;
  if (hasConfusionOrCollapse && (act.recent_heat_exposure !== "NONE" || act.recent_activity !== "RESTING")) {
    heatIllnessPatternDetected = true;
    triggers.push({
      ruleId: "HEAT_ILLNESS_SEVERE_CONFUSION_COLLAPSE",
      ruleName: "Suspected severe heat illness (confusion/collapse)",
      ruleVersion: params.ruleSet.ruleVersion,
      riskLevel: "RED",
      thresholdReviewStatus: params.ruleSet.thresholdReviewStatus,
      category: "ACTIVITY_AND_HEAT",
      parameter: "HEAT_CONTEXT",
      recordedValueText: `Heat: ${act.recent_heat_exposure}, Activity: ${act.recent_activity}, Symptom: CONFUSION_OR_COLLAPSE`,
      reasonText:
        "Confusion or collapse following heat exposure/exertion triggers urgent heat-stroke screening pathway even if temperature is unavailable.",
      actionText:
        "Initiate urgent emergency cooling support per approved protocol and immediate referral to PHC/hospital.",
      sourceName: "WHO Heat and Health Guidance",
    });
  } else if ((activeOutdoorWork && hasHeatExhaustionSymptoms) || (act.recent_heat_exposure === "EXTREME" && hasHeatExhaustionSymptoms)) {
    heatIllnessPatternDetected = true;
    triggers.push({
      ruleId: "HEAT_ILLNESS_EXHAUSTION_PATTERN",
      ruleName: "Heat exposure with exertion symptoms",
      ruleVersion: params.ruleSet.ruleVersion,
      riskLevel: "ORANGE",
      thresholdReviewStatus: params.ruleSet.thresholdReviewStatus,
      category: "ACTIVITY_AND_HEAT",
      parameter: "HEAT_CONTEXT",
      recordedValueText: `Heat: ${act.recent_heat_exposure}, Activity: ${act.recent_activity}, Symptoms: ${act.symptoms_during_activity.join(", ")}`,
      reasonText:
        "Prolonged/extreme heat exposure or outdoor exertion accompanied by dizziness, cramps, weakness, nausea, or sweating requires prompt heat-illness assessment.",
      actionText:
        "Move patient to cool shade, hydrate if conscious and able to drink safely, and contact PHC medical officer promptly.",
      sourceName: "WHO Heat and Health Guidance",
    });
  }

  // Adult BP after recent exertion (original vs repeat readings preserved distinctly)
  let postActivityUnrestedBpDetected = false;
  let activityAffectedInterpretation = false;
  const adultGroup = params.ageProfile.completedYears >= 18;
  const isRecentExertion =
    act.recent_activity !== "RESTING" &&
    (!act.resting_before_measurement ||
      (act.minutes_since_activity !== null && act.minutes_since_activity < 30));

  if (adultGroup && (sysInfo.initial || diaInfo.initial) && isRecentExertion) {
    const initialHigh =
      (sysInfo.initial && sysInfo.initial.numericValue >= 140) ||
      (diaInfo.initial && diaInfo.initial.numericValue >= 90);
    const hasRepeat = Boolean(sysInfo.repeat || diaInfo.repeat);

    if (initialHigh && !hasRepeat) {
      postActivityUnrestedBpDetected = true;
      activityAffectedInterpretation = true;
      triggers.push({
        ruleId: "ACTIVITY_BP_UNRESTED_RECHECK",
        ruleName: "Elevated BP recorded shortly after physical activity without rest repeat",
        ruleVersion: params.ruleSet.ruleVersion,
        riskLevel: "AMBER",
        thresholdReviewStatus: params.ruleSet.thresholdReviewStatus,
        category: "ACTIVITY_AND_HEAT",
        parameter: "BP_COMPOUND",
        recordedValueText: `${sysInfo.initial?.numericValue ?? "--"}/${diaInfo.initial?.numericValue ?? "--"} mmHg (${act.recent_activity}, rest=${act.resting_before_measurement})`,
        unit: "mmHg",
        isRepeatReading: false,
        reasonText:
          "BP reading was taken without standard 5+ minutes seated rest / within 30 minutes of physical exertion. No mathematical subtraction was applied.",
        actionText:
          "If no danger signs exist, seat patient comfortably in shade for at least 5 minutes and take a repeat BP measurement while preserving both readings.",
        sourceName: "2024 ESC / IHCI BP Measurement Protocol",
      });
    } else if (initialHigh && hasRepeat) {
      const repeatHigh =
        (sysInfo.repeat && sysInfo.repeat.numericValue >= 140) ||
        (diaInfo.repeat && diaInfo.repeat.numericValue >= 90);
      activityAffectedInterpretation = true;
      if (!repeatHigh) {
        triggers.push({
          ruleId: "ACTIVITY_BP_INITIAL_ELEVATED_REST_NORMALIZED",
          ruleName: "Initial post-activity elevated BP normalized after rest",
          ruleVersion: params.ruleSet.ruleVersion,
          riskLevel: "AMBER",
          thresholdReviewStatus: params.ruleSet.thresholdReviewStatus,
          category: "ACTIVITY_AND_HEAT",
          parameter: "BP_COMPOUND",
          recordedValueText: `Initial ${sysInfo.initial?.numericValue ?? "--"}/${diaInfo.initial?.numericValue ?? "--"} mmHg -> Rest repeat ${sysInfo.repeat?.numericValue ?? "--"}/${diaInfo.repeat?.numericValue ?? "--"} mmHg`,
          unit: "mmHg",
          isRepeatReading: true,
          reasonText:
            "Initial BP after exertion exceeded 140/90 mmHg and normalized after proper rest; original reading is preserved without mathematical adjustment.",
          actionText:
            "Record resting repeat measurement and monitor BP at next scheduled screening; seek care if symptoms develop.",
          sourceName: "2024 ESC / IHCI BP Measurement Protocol",
        });
      }
    }
  }

  // Measurement quality flag
  if (act.measurement_quality !== "GOOD") {
    triggers.push({
      ruleId: "MEASUREMENT_QUALITY_SUBOPTIMAL",
      ruleName: "Questionable or poor measurement quality",
      ruleVersion: params.ruleSet.ruleVersion,
      riskLevel: "AMBER",
      thresholdReviewStatus: params.ruleSet.thresholdReviewStatus,
      category: "DATA_QUALITY_OR_DELEGATION",
      parameter: "MEASUREMENT_QUALITY",
      recordedValueText: act.measurement_quality,
      reasonText: `Measurement quality marked as ${act.measurement_quality}; verify device placement, patient calm state, and recheck reading.`,
      actionText:
        "Recheck measurements using proper technique; escalate immediately if clinical danger signs are present.",
      sourceName: "SwasthSetu Measurement Quality Safeguard",
    });
  }

  const feverPreservedDespiteActivity =
    tempC !== undefined && tempC >= 38.0 && act.recent_activity !== "RESTING";

  const explanationParts: string[] = [];
  if (postActivityUnrestedBpDetected) {
    explanationParts.push(
      "Activity context affected BP interpretation: reading was recorded without full pre-measurement rest, so repeat measurement after 5 minutes seated rest is indicated (no numeric subtraction applied)."
    );
  } else if (activityAffectedInterpretation) {
    explanationParts.push(
      "Activity context noted: both post-activity initial BP and resting repeat BP were preserved for full clinical history."
    );
  }
  if (feverPreservedDespiteActivity) {
    explanationParts.push(
      "Activity context did NOT alter fever interpretation: temperature >= 38.0°C is never relaxed due to outdoor work."
    );
  }
  if (heatIllnessPatternDetected) {
    explanationParts.push(
      "Heat exposure and exertion symptoms directly contributed to the heat-illness screening evaluation."
    );
  }
  if (explanationParts.length === 0) {
    explanationParts.push(
      `Activity (${act.recent_activity}) and heat exposure (${act.recent_heat_exposure}) were recorded; no numeric compensation applied.`
    );
  }

  return {
    triggers,
    activityInterpretation: {
      activityAffectedInterpretation,
      postActivityUnrestedBpDetected,
      heatIllnessPatternDetected,
      feverPreservedDespiteActivity,
      explanationText: explanationParts.join(" "),
    },
  };
}
