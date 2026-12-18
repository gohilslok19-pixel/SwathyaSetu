import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  RuleGovernanceError,
  activateRuleSet,
  approveRuleSet,
  checkDeviceRuleFreshness,
  computeRuleSetChecksum,
  evaluateScreeningVisit,
  type ClinicalRuleSetVersion,
  type ScreeningMeasurement,
} from "../src";

const REF_TIME = "2026-12-17T10:00:00Z";

function loadApprovedTestRuleSet(): ClinicalRuleSetVersion {
  const filePath = path.resolve(
    __dirname,
    "..",
    "..",
    "rules",
    "reference-screening-rules.v1.json"
  );
  const raw = JSON.parse(fs.readFileSync(filePath, "utf8")) as ClinicalRuleSetVersion;
  const draft: ClinicalRuleSetVersion = {
    ...raw,
    checksumSha256: computeRuleSetChecksum(raw),
  };
  const reviewer = {
    userId: "00000000-0000-4000-8000-000000000099",
    fullName: "Dr. Meera Deshmukh (Test Signoff)",
    role: "DOCTOR" as const,
    isAuthorizedClinicalReviewer: true,
  };
  const approved = approveRuleSet(draft, reviewer, "2026-12-17T08:00:00Z");
  return activateRuleSet(approved, reviewer, "2026-12-17T08:30:00Z", "2027-12-17T08:30:00Z");
}

const RESTING_ACTIVITY = {
  recent_activity: "RESTING" as const,
  recent_heat_exposure: "NONE" as const,
  minutes_since_activity: null,
  resting_before_measurement: true,
  symptoms_during_activity: [] as const,
  measurement_quality: "GOOD" as const,
  repeat_measurement_available: false,
  repeat_measurement_time: null,
};

function meas(
  measurementType: ScreeningMeasurement["measurementType"],
  numericValue: number,
  unit: ScreeningMeasurement["unit"],
  extra: Partial<ScreeningMeasurement> = {}
): ScreeningMeasurement {
  return {
    measurementType,
    numericValue,
    unit,
    measuredAtUtc: REF_TIME,
    source: "DEVICE_MANUAL",
    isRepeatMeasurement: false,
    ...extra,
  };
}

test("newborn (0–6 days): high temp, low temp, and fast breathing >= 60 trigger RED", () => {
  const ruleSet = loadApprovedTestRuleSet();

  const highTemp = evaluateScreeningVisit(
    {
      visitClientEventUuid: "00000000-0000-4000-8000-000000001001",
      patient: { dateOfBirth: "2026-12-14", sex: "FEMALE" },
      recordedAtUtc: REF_TIME,
      originMode: "OFFLINE",
      measurements: [meas("TEMPERATURE", 38.2, "degC", { temperatureMethod: "AXILLARY" })],
      symptoms: [],
      activityContext: RESTING_ACTIVITY,
    },
    { ruleSet, evaluationMode: "PRODUCTION_CLINICAL", evaluationSource: "LOCAL_DEVICE", evaluatedAtUtc: REF_TIME }
  );
  assert.equal(highTemp.riskLevel, "RED");
  assert.equal(highTemp.legacyRiskLevel, "CRITICAL");
  assert.ok(highTemp.evidence.ruleIds.includes("NB_TEMP_HIGH"));

  const lowTemp = evaluateScreeningVisit(
    {
      visitClientEventUuid: "00000000-0000-4000-8000-000000001002",
      patient: { dateOfBirth: "2026-12-15", sex: "MALE" },
      recordedAtUtc: REF_TIME,
      originMode: "OFFLINE",
      measurements: [meas("TEMPERATURE", 35.1, "degC")],
      symptoms: [],
      activityContext: RESTING_ACTIVITY,
    },
    { ruleSet, evaluationMode: "PRODUCTION_CLINICAL", evaluationSource: "LOCAL_DEVICE", evaluatedAtUtc: REF_TIME }
  );
  assert.equal(lowTemp.riskLevel, "RED");
  assert.ok(lowTemp.evidence.ruleIds.includes("NB_TEMP_LOW"));

  const fastBreathing = evaluateScreeningVisit(
    {
      visitClientEventUuid: "00000000-0000-4000-8000-000000001003",
      patient: { dateOfBirth: "2026-12-13", sex: "FEMALE" },
      recordedAtUtc: REF_TIME,
      originMode: "OFFLINE",
      measurements: [meas("RESPIRATORY_RATE", 64, "breaths/min")],
      symptoms: [],
      activityContext: RESTING_ACTIVITY,
    },
    { ruleSet, evaluationMode: "PRODUCTION_CLINICAL", evaluationSource: "LOCAL_DEVICE", evaluatedAtUtc: REF_TIME }
  );
  assert.equal(fastBreathing.riskLevel, "RED");
  assert.ok(fastBreathing.evidence.ruleIds.includes("NB_RR_FAST"));
});

test("young infant poor feeding -> RED; infant >= 50 RR vs toddler >= 40 RR age-stratified", () => {
  const ruleSet = loadApprovedTestRuleSet();

  const youngInfant = evaluateScreeningVisit(
    {
      visitClientEventUuid: "00000000-0000-4000-8000-000000001004",
      patient: { dateOfBirth: "2026-11-20", sex: "MALE" },
      recordedAtUtc: REF_TIME,
      originMode: "OFFLINE",
      measurements: [],
      symptoms: [{ symptomCode: "poor_feeding", symptomLabel: "Poor feeding", reportedByCaregiver: true }],
      activityContext: RESTING_ACTIVITY,
    },
    { ruleSet, evaluationMode: "PRODUCTION_CLINICAL", evaluationSource: "LOCAL_DEVICE", evaluatedAtUtc: REF_TIME }
  );
  assert.equal(youngInfant.riskLevel, "RED");
  assert.ok(youngInfant.evidence.ruleIds.includes("NB_YI_DANGER_SIGNS"));

  // Infant (4 months) with RR 44 is below 50 -> GREEN; RR 52 -> ORANGE
  const infant44 = evaluateScreeningVisit(
    {
      visitClientEventUuid: "00000000-0000-4000-8000-000000001005",
      patient: { dateOfBirth: "2026-08-01", sex: "FEMALE" },
      recordedAtUtc: REF_TIME,
      originMode: "OFFLINE",
      measurements: [meas("RESPIRATORY_RATE", 44, "breaths/min", { respiratoryChildState: "CALM", respiratoryCountedFullMinute: true })],
      symptoms: [],
      activityContext: RESTING_ACTIVITY,
    },
    { ruleSet, evaluationMode: "PRODUCTION_CLINICAL", evaluationSource: "LOCAL_DEVICE", evaluatedAtUtc: REF_TIME }
  );
  assert.equal(infant44.riskLevel, "GREEN");

  const infant52 = evaluateScreeningVisit(
    {
      visitClientEventUuid: "00000000-0000-4000-8000-000000001006",
      patient: { dateOfBirth: "2026-08-01", sex: "FEMALE" },
      recordedAtUtc: REF_TIME,
      originMode: "OFFLINE",
      measurements: [
        meas("RESPIRATORY_RATE", 52, "breaths/min", { respiratoryChildState: "CALM", respiratoryCountedFullMinute: true }),
        meas("SPO2", 92, "percent"),
      ],
      symptoms: [],
      activityContext: RESTING_ACTIVITY,
    },
    { ruleSet, evaluationMode: "PRODUCTION_CLINICAL", evaluationSource: "LOCAL_DEVICE", evaluatedAtUtc: REF_TIME }
  );
  assert.equal(infant52.riskLevel, "ORANGE");
  assert.ok(infant52.evidence.ruleIds.includes("INFANT_RR_FAST"));
  assert.ok(infant52.evidence.ruleIds.includes("COMBO_RESPIRATORY_FAST_RR_AND_BORDERLINE_SPO2"));

  // Four-year-old with RR 42 >= 40 -> ORANGE
  const toddler42 = evaluateScreeningVisit(
    {
      visitClientEventUuid: "00000000-0000-4000-8000-000000001007",
      patient: { dateOfBirth: "2022-05-01", sex: "MALE" },
      recordedAtUtc: REF_TIME,
      originMode: "OFFLINE",
      measurements: [meas("RESPIRATORY_RATE", 42, "breaths/min", { respiratoryChildState: "CALM" })],
      symptoms: [],
      activityContext: RESTING_ACTIVITY,
    },
    { ruleSet, evaluationMode: "PRODUCTION_CLINICAL", evaluationSource: "LOCAL_DEVICE", evaluatedAtUtc: REF_TIME }
  );
  assert.equal(toddler42.riskLevel, "ORANGE");
  assert.ok(toddler42.evidence.ruleIds.includes("TODDLER_RR_FAST"));
});

test("children (5–9y) & adolescents (10–17y) do NOT use adult BP cut-offs and flag missing percentile interpretation", () => {
  const ruleSet = loadApprovedTestRuleSet();

  const child7 = evaluateScreeningVisit(
    {
      visitClientEventUuid: "00000000-0000-4000-8000-000000001008",
      patient: { dateOfBirth: "2019-06-01", sex: "FEMALE" },
      recordedAtUtc: REF_TIME,
      originMode: "OFFLINE",
      measurements: [meas("BP_SYSTOLIC", 118, "mmHg"), meas("BP_DIASTOLIC", 76, "mmHg")],
      symptoms: [],
      activityContext: RESTING_ACTIVITY,
    },
    { ruleSet, evaluationMode: "PRODUCTION_CLINICAL", evaluationSource: "LOCAL_DEVICE", evaluatedAtUtc: REF_TIME }
  );
  assert.equal(child7.requiresClinicianInterpretation, true);
  assert.ok(child7.primaryReason.includes("Paediatric BP requires clinician interpretation"));
  assert.equal(child7.evidence.ruleIds.includes("ADULT_BP_STAGE_1_SCREEN"), false);

  const adolescentWithTable = evaluateScreeningVisit(
    {
      visitClientEventUuid: "00000000-0000-4000-8000-000000001009",
      patient: { dateOfBirth: "2013-01-01", sex: "MALE" },
      recordedAtUtc: REF_TIME,
      originMode: "OFFLINE",
      measurements: [
        meas("BP_SYSTOLIC", 136, "mmHg"),
        meas("BP_DIASTOLIC", 84, "mmHg"),
        meas("HEIGHT", 158, "cm"),
      ],
      symptoms: [],
      activityContext: RESTING_ACTIVITY,
    },
    {
      ruleSet,
      evaluationMode: "PRODUCTION_CLINICAL",
      evaluationSource: "LOCAL_DEVICE",
      evaluatedAtUtc: REF_TIME,
      paediatricBpResolver: () => ({
        interpreted: true,
        riskLevel: "ORANGE",
        reasonText: "Adolescent BP exceeds approved 95th percentile reference for age/sex/height.",
        actionText: "Refer to PHC medical officer for paediatric BP confirmation.",
      }),
    }
  );
  assert.equal(adolescentWithTable.riskLevel, "ORANGE");
  assert.equal(adolescentWithTable.requiresClinicianInterpretation, false);
});

test("adult BP rules: elevated resting BP, very high BP + chest pain, low BP + fainting, and SpO2 < 90", () => {
  const ruleSet = loadApprovedTestRuleSet();

  const elevated = evaluateScreeningVisit(
    {
      visitClientEventUuid: "00000000-0000-4000-8000-000000001010",
      patient: { dateOfBirth: "1988-03-10", sex: "MALE" },
      recordedAtUtc: REF_TIME,
      originMode: "ONLINE",
      measurements: [meas("BP_SYSTOLIC", 146, "mmHg"), meas("BP_DIASTOLIC", 86, "mmHg")],
      symptoms: [],
      activityContext: RESTING_ACTIVITY,
    },
    { ruleSet, evaluationMode: "PRODUCTION_CLINICAL", evaluationSource: "SERVER", evaluatedAtUtc: REF_TIME }
  );
  assert.equal(elevated.riskLevel, "AMBER");
  assert.ok(elevated.primaryReason.includes("not a single-visit diagnosis"));

  const crisisWithChestPain = evaluateScreeningVisit(
    {
      visitClientEventUuid: "00000000-0000-4000-8000-000000001011",
      patient: { dateOfBirth: "1972-03-10", sex: "MALE" },
      recordedAtUtc: REF_TIME,
      originMode: "OFFLINE",
      measurements: [meas("BP_SYSTOLIC", 184, "mmHg"), meas("BP_DIASTOLIC", 112, "mmHg")],
      symptoms: [{ symptomCode: "chest_pain", symptomLabel: "Chest pain", severity: "DANGER_SIGN" }],
      activityContext: RESTING_ACTIVITY,
    },
    { ruleSet, evaluationMode: "PRODUCTION_CLINICAL", evaluationSource: "LOCAL_DEVICE", evaluatedAtUtc: REF_TIME }
  );
  assert.equal(crisisWithChestPain.riskLevel, "RED");

  const lowBpFainting = evaluateScreeningVisit(
    {
      visitClientEventUuid: "00000000-0000-4000-8000-000000001012",
      patient: { dateOfBirth: "1955-03-10", sex: "FEMALE" },
      recordedAtUtc: REF_TIME,
      originMode: "OFFLINE",
      measurements: [meas("BP_SYSTOLIC", 84, "mmHg"), meas("BP_DIASTOLIC", 56, "mmHg")],
      symptoms: [{ symptomCode: "fainting", symptomLabel: "Fainting episode" }],
      activityContext: RESTING_ACTIVITY,
    },
    { ruleSet, evaluationMode: "PRODUCTION_CLINICAL", evaluationSource: "LOCAL_DEVICE", evaluatedAtUtc: REF_TIME }
  );
  assert.equal(lowBpFainting.riskLevel, "RED");
  assert.ok(lowBpFainting.evidence.ruleIds.includes("COMBO_HYPOTENSION_WITH_PERFUSION_SYMPTOMS"));

  const lowSpo2 = evaluateScreeningVisit(
    {
      visitClientEventUuid: "00000000-0000-4000-8000-000000001013",
      patient: { dateOfBirth: "1990-01-01", sex: "FEMALE" },
      recordedAtUtc: REF_TIME,
      originMode: "OFFLINE",
      measurements: [meas("SPO2", 88, "percent")],
      symptoms: [],
      activityContext: RESTING_ACTIVITY,
    },
    { ruleSet, evaluationMode: "PRODUCTION_CLINICAL", evaluationSource: "LOCAL_DEVICE", evaluatedAtUtc: REF_TIME }
  );
  assert.equal(lowSpo2.riskLevel, "RED");
  assert.ok(lowSpo2.evidence.ruleIds.includes("SPO2_URGENT"));
});

test("activity & heat rules: fever never relaxed outdoors, unrested BP preserved, repeat BP tracked, heat confusion -> RED", () => {
  const ruleSet = loadApprovedTestRuleSet();

  // Fever after outdoor farm work stays flagged (never relaxed)
  const feverOutdoors = evaluateScreeningVisit(
    {
      visitClientEventUuid: "00000000-0000-4000-8000-000000001014",
      patient: { dateOfBirth: "1992-05-01", sex: "FEMALE" },
      recordedAtUtc: REF_TIME,
      originMode: "OFFLINE",
      measurements: [meas("TEMPERATURE", 38.4, "degC", { temperatureMethod: "ORAL" })],
      symptoms: [],
      activityContext: {
        ...RESTING_ACTIVITY,
        recent_activity: "FARM_WORK",
        recent_heat_exposure: "PROLONGED",
        minutes_since_activity: 10,
        resting_before_measurement: false,
      },
    },
    { ruleSet, evaluationMode: "PRODUCTION_CLINICAL", evaluationSource: "LOCAL_DEVICE", evaluatedAtUtc: REF_TIME }
  );
  assert.equal(feverOutdoors.riskLevel, "AMBER");
  assert.equal(feverOutdoors.evidence.activityInterpretation.feverPreservedDespiteActivity, true);

  // High BP right after heavy farm work without repeat -> preserved & flagged AMBER recheck
  const bpAfterWork = evaluateScreeningVisit(
    {
      visitClientEventUuid: "00000000-0000-4000-8000-000000001015",
      patient: { dateOfBirth: "1978-05-01", sex: "MALE" },
      recordedAtUtc: REF_TIME,
      originMode: "OFFLINE",
      measurements: [meas("BP_SYSTOLIC", 148, "mmHg"), meas("BP_DIASTOLIC", 88, "mmHg")],
      symptoms: [],
      activityContext: {
        ...RESTING_ACTIVITY,
        recent_activity: "FARM_WORK",
        minutes_since_activity: 5,
        resting_before_measurement: false,
      },
    },
    { ruleSet, evaluationMode: "PRODUCTION_CLINICAL", evaluationSource: "LOCAL_DEVICE", evaluatedAtUtc: REF_TIME }
  );
  assert.equal(bpAfterWork.riskLevel, "AMBER");
  assert.equal(bpAfterWork.evidence.activityInterpretation.postActivityUnrestedBpDetected, true);
  assert.equal(bpAfterWork.evidence.measurementsUsed[0]?.recordedValue, 148);

  // Repeat BP after rest normalizes: BOTH original & repeat preserved
  const bpRepeatRest = evaluateScreeningVisit(
    {
      visitClientEventUuid: "00000000-0000-4000-8000-000000001016",
      patient: { dateOfBirth: "1978-05-01", sex: "MALE" },
      recordedAtUtc: REF_TIME,
      originMode: "OFFLINE",
      measurements: [
        meas("BP_SYSTOLIC", 148, "mmHg", {
          measurementId: "00000000-0000-4000-8000-000000002001",
          measuredAtUtc: "2026-12-17T09:45:00Z",
          isRepeatMeasurement: false,
        }),
        meas("BP_SYSTOLIC", 128, "mmHg", {
          measurementId: "00000000-0000-4000-8000-000000002002",
          supersedesMeasurementId: "00000000-0000-4000-8000-000000002001",
          measuredAtUtc: "2026-12-17T09:58:00Z",
          isRepeatMeasurement: true,
        }),
      ],
      symptoms: [],
      activityContext: {
        ...RESTING_ACTIVITY,
        recent_activity: "FARM_WORK",
        minutes_since_activity: 15,
        resting_before_measurement: false,
        repeat_measurement_available: true,
        repeat_measurement_time: "2026-12-17T09:58:00Z",
      },
    },
    { ruleSet, evaluationMode: "PRODUCTION_CLINICAL", evaluationSource: "LOCAL_DEVICE", evaluatedAtUtc: REF_TIME }
  );
  assert.equal(bpRepeatRest.evidence.measurementsUsed.length, 2);
  assert.equal(bpRepeatRest.riskLevel, "AMBER");
  assert.ok(bpRepeatRest.evidence.ruleIds.includes("ACTIVITY_BP_INITIAL_ELEVATED_REST_NORMALIZED"));

  // Heat exposure with confusion triggers RED even without temperature
  const heatConfusion = evaluateScreeningVisit(
    {
      visitClientEventUuid: "00000000-0000-4000-8000-000000001017",
      patient: { dateOfBirth: "1985-05-01", sex: "MALE" },
      recordedAtUtc: REF_TIME,
      originMode: "OFFLINE",
      measurements: [],
      symptoms: [],
      activityContext: {
        ...RESTING_ACTIVITY,
        recent_activity: "FARM_WORK",
        recent_heat_exposure: "EXTREME",
        minutes_since_activity: 2,
        resting_before_measurement: false,
        symptoms_during_activity: ["CONFUSION_OR_COLLAPSE"],
      },
    },
    { ruleSet, evaluationMode: "PRODUCTION_CLINICAL", evaluationSource: "LOCAL_DEVICE", evaluatedAtUtc: REF_TIME }
  );
  assert.equal(heatConfusion.riskLevel, "RED");
  assert.ok(heatConfusion.evidence.ruleIds.includes("HEAT_ILLNESS_SEVERE_CONFUSION_COLLAPSE"));
});

test("pregnancy danger sign -> RED; unknown glucose fasting -> AMBER; offline stale warning + unapproved block", () => {
  const ruleSet = loadApprovedTestRuleSet();

  const pregnantDanger = evaluateScreeningVisit(
    {
      visitClientEventUuid: "00000000-0000-4000-8000-000000001018",
      patient: {
        dateOfBirth: "1999-04-01",
        sex: "FEMALE",
        pregnancyStatus: "PREGNANT",
        gestationWeeks: 32,
      },
      recordedAtUtc: REF_TIME,
      originMode: "OFFLINE",
      measurements: [meas("BP_SYSTOLIC", 122, "mmHg")],
      symptoms: [{ symptomCode: "reduced_fetal_movement", symptomLabel: "Reduced fetal movement" }],
      activityContext: RESTING_ACTIVITY,
    },
    {
      ruleSet,
      evaluationMode: "PRODUCTION_CLINICAL",
      evaluationSource: "LOCAL_DEVICE",
      evaluatedAtUtc: REF_TIME,
      freshnessStatus: checkDeviceRuleFreshness({
        deviceRuleVersion: "v0.9",
        deviceChecksum: "old",
        serverLatestVersion: "v1.0",
        serverLatestChecksum: "new",
      }),
    }
  );
  assert.equal(pregnantDanger.riskLevel, "RED");
  assert.equal(pregnantDanger.evidence.pregnancyOverlayApplied, true);
  assert.equal(pregnantDanger.staleRuleWarning?.isStale, true);
  assert.ok(pregnantDanger.diagnosisDisclaimer.includes("not a clinical diagnosis"));

  const unknownGlucose = evaluateScreeningVisit(
    {
      visitClientEventUuid: "00000000-0000-4000-8000-000000001019",
      patient: { dateOfBirth: "1970-01-01", sex: "FEMALE" },
      recordedAtUtc: REF_TIME,
      originMode: "OFFLINE",
      measurements: [meas("BLOOD_SUGAR", 155, "mg/dL", { glucoseFastingStatus: "UNKNOWN" })],
      symptoms: [],
      activityContext: RESTING_ACTIVITY,
    },
    { ruleSet, evaluationMode: "PRODUCTION_CLINICAL", evaluationSource: "LOCAL_DEVICE", evaluatedAtUtc: REF_TIME }
  );
  assert.equal(unknownGlucose.riskLevel, "AMBER");
  assert.ok(unknownGlucose.evidence.ruleIds.includes("GLUCOSE_UNKNOWN_FASTING_STATUS"));

  const draftRuleSet: ClinicalRuleSetVersion = {
    ...ruleSet,
    status: "DRAFT",
    thresholdReviewStatus: "REFERENCE_ONLY",
  };
  draftRuleSet.checksumSha256 = computeRuleSetChecksum(draftRuleSet);

  assert.throws(
    () =>
      evaluateScreeningVisit(
        {
          visitClientEventUuid: "00000000-0000-4000-8000-000000001020",
          patient: { dateOfBirth: "1990-01-01", sex: "FEMALE" },
          recordedAtUtc: REF_TIME,
          originMode: "OFFLINE",
          measurements: [],
          symptoms: [],
          activityContext: RESTING_ACTIVITY,
        },
        { ruleSet: draftRuleSet, evaluationMode: "PRODUCTION_CLINICAL", evaluationSource: "LOCAL_DEVICE" }
      ),
    RuleGovernanceError
  );
});
