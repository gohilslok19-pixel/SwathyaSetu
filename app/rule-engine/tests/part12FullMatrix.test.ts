import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  RuleValidationError,
  UnitMismatchError,
  activateRuleSet,
  approveRuleSet,
  checkDeviceRuleFreshness,
  computeRuleSetChecksum,
  evaluateScreeningVisit,
  type ClinicalRuleSetVersion,
  type ScreeningMeasurement,
} from "../src";

const REF_UTC = "2026-12-17T12:00:00Z";

function createActiveVersion(versionTag = "v1.0.0-clinical-test"): ClinicalRuleSetVersion {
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
    ruleVersion: versionTag,
    rules: raw.rules.map((r) => ({ ...r, rule_version: versionTag })),
    checksumSha256: "",
  };
  draft.checksumSha256 = computeRuleSetChecksum(draft);

  const reviewer = {
    userId: "00000000-0000-4000-8000-000000000101",
    fullName: "Dr. Meera Deshmukh",
    role: "DOCTOR" as const,
    isAuthorizedClinicalReviewer: true,
    medicalRegistrationRef: "MMC-TEST-2026",
  };
  const approved = approveRuleSet(draft, reviewer, "2026-12-17T08:00:00Z");
  return activateRuleSet(approved, reviewer, "2026-12-17T08:30:00Z", "2027-12-17T08:30:00Z");
}

const RESTING = {
  recent_activity: "RESTING" as const,
  recent_heat_exposure: "NONE" as const,
  minutes_since_activity: null,
  resting_before_measurement: true,
  symptoms_during_activity: [] as const,
  measurement_quality: "GOOD" as const,
  repeat_measurement_available: false,
  repeat_measurement_time: null,
};

function m(
  measurementType: ScreeningMeasurement["measurementType"],
  numericValue: number,
  unit: ScreeningMeasurement["unit"],
  extra: Partial<ScreeningMeasurement> = {}
): ScreeningMeasurement {
  return {
    measurementType,
    numericValue,
    unit,
    measuredAtUtc: REF_UTC,
    source: "DEVICE_MANUAL",
    isRepeatMeasurement: false,
    ...extra,
  };
}

test("Part 12 complete matrix (scenarios 1–25 + safety invariants)", () => {
  const v1 = createActiveVersion("v1.0.0-matrix");
  const evalOpts = {
    ruleSet: v1,
    evaluationMode: "PRODUCTION_CLINICAL" as const,
    evaluationSource: "LOCAL_DEVICE" as const,
    evaluatedAtUtc: REF_UTC,
  };

  // 1–3. Newborn: high temp, low temp, fast breathing >= 60
  assert.equal(
    evaluateScreeningVisit(
      {
        visitClientEventUuid: "00000000-0000-4000-8000-000000006001",
        patient: { dateOfBirth: "2026-12-15", sex: "FEMALE" },
        recordedAtUtc: REF_UTC,
        originMode: "OFFLINE",
        measurements: [m("TEMPERATURE", 38.1, "degC")],
        symptoms: [],
        activityContext: RESTING,
      },
      evalOpts
    ).riskLevel,
    "RED"
  );
  assert.equal(
    evaluateScreeningVisit(
      {
        visitClientEventUuid: "00000000-0000-4000-8000-000000006002",
        patient: { dateOfBirth: "2026-12-15", sex: "MALE" },
        recordedAtUtc: REF_UTC,
        originMode: "OFFLINE",
        measurements: [m("TEMPERATURE", 35.2, "degC")],
        symptoms: [],
        activityContext: RESTING,
      },
      evalOpts
    ).riskLevel,
    "RED"
  );
  assert.equal(
    evaluateScreeningVisit(
      {
        visitClientEventUuid: "00000000-0000-4000-8000-000000006003",
        patient: { dateOfBirth: "2026-12-14", sex: "FEMALE" },
        recordedAtUtc: REF_UTC,
        originMode: "OFFLINE",
        measurements: [m("RESPIRATORY_RATE", 62, "breaths/min")],
        symptoms: [],
        activityContext: RESTING,
      },
      evalOpts
    ).riskLevel,
    "RED"
  );

  // 4. Young infant (7–59d) poor feeding
  assert.equal(
    evaluateScreeningVisit(
      {
        visitClientEventUuid: "00000000-0000-4000-8000-000000006004",
        patient: { dateOfBirth: "2026-11-25", sex: "MALE" },
        recordedAtUtc: REF_UTC,
        originMode: "OFFLINE",
        measurements: [],
        symptoms: [{ symptomCode: "poor_feeding", symptomLabel: "Poor feeding" }],
        activityContext: RESTING,
      },
      evalOpts
    ).riskLevel,
    "RED"
  );

  // 5–6. Infant >= 50 RR vs 4-year-old >= 40 RR
  assert.equal(
    evaluateScreeningVisit(
      {
        visitClientEventUuid: "00000000-0000-4000-8000-000000006005",
        patient: { dateOfBirth: "2026-07-01", sex: "FEMALE" },
        recordedAtUtc: REF_UTC,
        originMode: "OFFLINE",
        measurements: [m("RESPIRATORY_RATE", 52, "breaths/min")],
        symptoms: [],
        activityContext: RESTING,
      },
      evalOpts
    ).riskLevel,
    "ORANGE"
  );
  assert.equal(
    evaluateScreeningVisit(
      {
        visitClientEventUuid: "00000000-0000-4000-8000-000000006006",
        patient: { dateOfBirth: "2022-06-01", sex: "MALE" },
        recordedAtUtc: REF_UTC,
        originMode: "OFFLINE",
        measurements: [m("RESPIRATORY_RATE", 42, "breaths/min")],
        symptoms: [],
        activityContext: RESTING,
      },
      evalOpts
    ).riskLevel,
    "ORANGE"
  );

  // 7–8. Child 7y & Adolescent 14y never use adult BP cut-offs
  const child7 = evaluateScreeningVisit(
    {
      visitClientEventUuid: "00000000-0000-4000-8000-000000006007",
      patient: { dateOfBirth: "2019-06-01", sex: "FEMALE" },
      recordedAtUtc: REF_UTC,
      originMode: "OFFLINE",
      measurements: [m("BP_SYSTOLIC", 142, "mmHg"), m("BP_DIASTOLIC", 92, "mmHg")],
      symptoms: [],
      activityContext: RESTING,
    },
    evalOpts
  );
  assert.equal(child7.requiresClinicianInterpretation, true);
  assert.equal(child7.evidence.ruleIds.includes("ADULT_BP_STAGE_1_SCREEN"), false);

  const teen14 = evaluateScreeningVisit(
    {
      visitClientEventUuid: "00000000-0000-4000-8000-000000006008",
      patient: { dateOfBirth: "2012-06-01", sex: "MALE" },
      recordedAtUtc: REF_UTC,
      originMode: "OFFLINE",
      measurements: [
        m("BP_SYSTOLIC", 136, "mmHg"),
        m("BP_DIASTOLIC", 86, "mmHg"),
        m("HEIGHT", 160, "cm"),
      ],
      symptoms: [],
      activityContext: RESTING,
    },
    {
      ...evalOpts,
      paediatricBpResolver: () => ({
        interpreted: true,
        riskLevel: "ORANGE",
        reasonText: "Adolescent BP exceeds approved 95th percentile table.",
        actionText: "Refer for PHC clinical confirmation.",
      }),
    }
  );
  assert.equal(teen14.riskLevel, "ORANGE");

  // 9–12. Adult elevated BP, crisis + chest pain, low BP + fainting, low SpO2
  assert.equal(
    evaluateScreeningVisit(
      {
        visitClientEventUuid: "00000000-0000-4000-8000-000000006009",
        patient: { dateOfBirth: "1986-01-01", sex: "FEMALE" },
        recordedAtUtc: REF_UTC,
        originMode: "OFFLINE",
        measurements: [m("BP_SYSTOLIC", 144, "mmHg"), m("BP_DIASTOLIC", 84, "mmHg")],
        symptoms: [],
        activityContext: RESTING,
      },
      evalOpts
    ).riskLevel,
    "AMBER"
  );
  assert.equal(
    evaluateScreeningVisit(
      {
        visitClientEventUuid: "00000000-0000-4000-8000-000000006010",
        patient: { dateOfBirth: "1974-01-01", sex: "MALE" },
        recordedAtUtc: REF_UTC,
        originMode: "OFFLINE",
        measurements: [m("BP_SYSTOLIC", 186, "mmHg"), m("BP_DIASTOLIC", 112, "mmHg")],
        symptoms: [{ symptomCode: "chest_pain", symptomLabel: "Chest pain" }],
        activityContext: RESTING,
      },
      evalOpts
    ).riskLevel,
    "RED"
  );
  assert.equal(
    evaluateScreeningVisit(
      {
        visitClientEventUuid: "00000000-0000-4000-8000-000000006011",
        patient: { dateOfBirth: "1956-01-01", sex: "FEMALE" },
        recordedAtUtc: REF_UTC,
        originMode: "OFFLINE",
        measurements: [m("BP_SYSTOLIC", 82, "mmHg")],
        symptoms: [{ symptomCode: "fainting", symptomLabel: "Fainting" }],
        activityContext: RESTING,
      },
      evalOpts
    ).riskLevel,
    "RED"
  );
  assert.equal(
    evaluateScreeningVisit(
      {
        visitClientEventUuid: "00000000-0000-4000-8000-000000006012",
        patient: { dateOfBirth: "1990-01-01", sex: "MALE" },
        recordedAtUtc: REF_UTC,
        originMode: "OFFLINE",
        measurements: [m("SPO2", 89, "percent")],
        symptoms: [],
        activityContext: RESTING,
      },
      evalOpts
    ).riskLevel,
    "RED"
  );

  // 13–16. Outdoor fever preserved, heavy work BP preserved, repeat after rest, heat + confusion -> RED
  const outdoorFever = evaluateScreeningVisit(
    {
      visitClientEventUuid: "00000000-0000-4000-8000-000000006013",
      patient: { dateOfBirth: "1991-01-01", sex: "FEMALE" },
      recordedAtUtc: REF_UTC,
      originMode: "OFFLINE",
      measurements: [m("TEMPERATURE", 38.3, "degC")],
      symptoms: [],
      activityContext: {
        ...RESTING,
        recent_activity: "FARM_WORK",
        recent_heat_exposure: "PROLONGED",
        resting_before_measurement: false,
      },
    },
    evalOpts
  );
  assert.equal(outdoorFever.riskLevel, "AMBER");
  assert.equal(outdoorFever.evidence.activityInterpretation.feverPreservedDespiteActivity, true);

  const postWorkBp = evaluateScreeningVisit(
    {
      visitClientEventUuid: "00000000-0000-4000-8000-000000006014",
      patient: { dateOfBirth: "1980-01-01", sex: "MALE" },
      recordedAtUtc: REF_UTC,
      originMode: "OFFLINE",
      measurements: [m("BP_SYSTOLIC", 150, "mmHg")],
      symptoms: [],
      activityContext: {
        ...RESTING,
        recent_activity: "HEAVY_LIFTING",
        minutes_since_activity: 5,
        resting_before_measurement: false,
      },
    },
    evalOpts
  );
  assert.equal(postWorkBp.evidence.measurementsUsed[0]?.recordedValue, 150);

  const bpRepeatAfterRest = evaluateScreeningVisit(
    {
      visitClientEventUuid: "00000000-0000-4000-8000-000000006015",
      patient: { dateOfBirth: "1980-01-01", sex: "MALE" },
      recordedAtUtc: REF_UTC,
      originMode: "OFFLINE",
      measurements: [
        m("BP_SYSTOLIC", 150, "mmHg", { measuredAtUtc: "2026-12-17T11:40:00Z", isRepeatMeasurement: false }),
        m("BP_SYSTOLIC", 124, "mmHg", { measuredAtUtc: REF_UTC, isRepeatMeasurement: true }),
      ],
      symptoms: [],
      activityContext: {
        ...RESTING,
        recent_activity: "HEAVY_LIFTING",
        minutes_since_activity: 15,
        resting_before_measurement: false,
        repeat_measurement_available: true,
        repeat_measurement_time: REF_UTC,
      },
    },
    evalOpts
  );
  assert.equal(bpRepeatAfterRest.evidence.measurementsUsed.length, 2);

  assert.equal(
    evaluateScreeningVisit(
      {
        visitClientEventUuid: "00000000-0000-4000-8000-000000006016",
        patient: { dateOfBirth: "1980-01-01", sex: "MALE" },
        recordedAtUtc: REF_UTC,
        originMode: "OFFLINE",
        measurements: [],
        symptoms: [],
        activityContext: {
          ...RESTING,
          recent_activity: "FARM_WORK",
          recent_heat_exposure: "EXTREME",
          resting_before_measurement: false,
          symptoms_during_activity: ["CONFUSION_OR_COLLAPSE"],
        },
      },
      evalOpts
    ).riskLevel,
    "RED"
  );

  // 17–18. Pregnancy danger sign -> RED; Glucose unknown fasting -> AMBER
  assert.equal(
    evaluateScreeningVisit(
      {
        visitClientEventUuid: "00000000-0000-4000-8000-000000006017",
        patient: { dateOfBirth: "1998-01-01", sex: "FEMALE", pregnancyStatus: "PREGNANT" },
        recordedAtUtc: REF_UTC,
        originMode: "OFFLINE",
        measurements: [],
        symptoms: [{ symptomCode: "vaginal_bleeding", symptomLabel: "Vaginal bleeding" }],
        activityContext: RESTING,
      },
      evalOpts
    ).riskLevel,
    "RED"
  );
  assert.equal(
    evaluateScreeningVisit(
      {
        visitClientEventUuid: "00000000-0000-4000-8000-000000006018",
        patient: { dateOfBirth: "1975-01-01", sex: "FEMALE" },
        recordedAtUtc: REF_UTC,
        originMode: "OFFLINE",
        measurements: [m("BLOOD_SUGAR", 142, "mg/dL", { glucoseFastingStatus: "UNKNOWN" })],
        symptoms: [],
        activityContext: RESTING,
      },
      evalOpts
    ).riskLevel,
    "AMBER"
  );

  // 19–20. Wrong unit & invalid value
  assert.throws(
    () =>
      evaluateScreeningVisit(
        {
          visitClientEventUuid: "00000000-0000-4000-8000-000000006019",
          patient: { dateOfBirth: "1990-01-01", sex: "FEMALE" },
          recordedAtUtc: REF_UTC,
          originMode: "OFFLINE",
          measurements: [m("BP_SYSTOLIC", 120, "degC")],
          symptoms: [],
          activityContext: RESTING,
        },
        evalOpts
      ),
    UnitMismatchError
  );
  assert.throws(
    () =>
      evaluateScreeningVisit(
        {
          visitClientEventUuid: "00000000-0000-4000-8000-000000006020",
          patient: { dateOfBirth: "1990-01-01", sex: "FEMALE" },
          recordedAtUtc: REF_UTC,
          originMode: "OFFLINE",
          measurements: [m("SPO2", -5, "percent")],
          symptoms: [],
          activityContext: RESTING,
        },
        evalOpts
      ),
    RuleValidationError
  );

  // 21–25. Offline evaluation, stale rule warning, deterministic event ID, historical version retention, offline danger sign
  const visitUuid = "00000000-0000-4000-8000-000000006025";
  const historicalOffline = evaluateScreeningVisit(
    {
      visitClientEventUuid: visitUuid,
      patient: { dateOfBirth: "1990-01-01", sex: "FEMALE" },
      recordedAtUtc: REF_UTC,
      originMode: "OFFLINE",
      measurements: [m("BP_SYSTOLIC", 116, "mmHg")],
      symptoms: [{ symptomCode: "convulsions", symptomLabel: "Convulsions" }],
      activityContext: RESTING,
    },
    {
      ...evalOpts,
      freshnessStatus: checkDeviceRuleFreshness({
        deviceRuleVersion: "v0.9.0",
        deviceChecksum: "old",
        serverLatestVersion: v1.ruleVersion,
        serverLatestChecksum: v1.checksumSha256,
      }),
    }
  );
  const v2 = createActiveVersion("v2.0.0-matrix");
  assert.equal(historicalOffline.riskLevel, "RED");
  assert.equal(historicalOffline.visitClientEventUuid, visitUuid);
  assert.equal(historicalOffline.staleRuleWarning?.isStale, true);
  assert.equal(historicalOffline.evidence.ruleVersion, "v1.0.0-matrix");
  assert.notEqual(v2.ruleVersion, historicalOffline.evidence.ruleVersion);
});
