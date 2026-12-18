import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  RuleValidationError,
  activateRuleSet,
  approveRuleSet,
  computeRuleSetChecksum,
  evaluateScreeningVisit,
  type ClinicalRuleSetVersion,
  type ScreeningMeasurement,
} from "../src";

const REF_TIME = "2026-12-17T11:00:00Z";

function makeActiveRuleSet(versionOverride?: string): ClinicalRuleSetVersion {
  const filePath = path.resolve(
    __dirname,
    "..",
    "..",
    "rules",
    "reference-screening-rules.v1.json"
  );
  const raw = JSON.parse(fs.readFileSync(filePath, "utf8")) as ClinicalRuleSetVersion;
  const version = versionOverride ?? "v1.0.0-test";
  const draft: ClinicalRuleSetVersion = {
    ...raw,
    ruleVersion: version,
    rules: raw.rules.map((r) => ({ ...r, rule_version: version })),
    checksumSha256: "",
  };
  draft.checksumSha256 = computeRuleSetChecksum(draft);

  const reviewer = {
    userId: "00000000-0000-4000-8000-000000000099",
    fullName: "Dr. Meera Deshmukh",
    role: "DOCTOR" as const,
    isAuthorizedClinicalReviewer: true,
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

test("Part 12: emergency danger sign while offline overrides completely normal vitals -> RED", () => {
  const ruleSet = makeActiveRuleSet();
  const res = evaluateScreeningVisit(
    {
      visitClientEventUuid: "00000000-0000-4000-8000-000000003001",
      patient: { dateOfBirth: "1985-05-15", sex: "FEMALE" },
      recordedAtUtc: REF_TIME,
      originMode: "OFFLINE",
      measurements: [
        meas("BP_SYSTOLIC", 118, "mmHg"),
        meas("BP_DIASTOLIC", 76, "mmHg"),
        meas("SPO2", 98, "percent"),
        meas("TEMPERATURE", 36.8, "degC"),
      ],
      symptoms: [{ symptomCode: "convulsions", symptomLabel: "Convulsions", severity: "DANGER_SIGN" }],
      activityContext: RESTING,
    },
    { ruleSet, evaluationMode: "PRODUCTION_CLINICAL", evaluationSource: "LOCAL_DEVICE", evaluatedAtUtc: REF_TIME }
  );

  assert.equal(res.riskLevel, "RED");
  assert.ok(res.evidence.ruleIds.includes("EMERGENCY_DANGER_SIGN_OVERRIDE"));
  assert.equal(res.requiresHumanReview, true);
});

test("Part 12: adult BP thresholds are NEVER applied to adolescents without percentile table", () => {
  const ruleSet = makeActiveRuleSet();
  const res = evaluateScreeningVisit(
    {
      visitClientEventUuid: "00000000-0000-4000-8000-000000003002",
      patient: { dateOfBirth: "2012-01-01", sex: "MALE" },
      recordedAtUtc: REF_TIME,
      originMode: "OFFLINE",
      measurements: [meas("BP_SYSTOLIC", 145, "mmHg"), meas("BP_DIASTOLIC", 92, "mmHg")],
      symptoms: [],
      activityContext: RESTING,
    },
    { ruleSet, evaluationMode: "PRODUCTION_CLINICAL", evaluationSource: "LOCAL_DEVICE", evaluatedAtUtc: REF_TIME }
  );

  assert.equal(res.requiresClinicianInterpretation, true);
  assert.equal(res.evidence.ruleIds.includes("ADULT_BP_STAGE_1_SCREEN"), false);
  assert.ok(res.evidence.ruleIds.includes("PAEDIATRIC_BP_NEEDS_INTERPRETATION"));
});

test("Part 12: pregnancy overlay escalates elevated BP (>= 140/90) to ORANGE and older-adult postural drop triggers ORANGE", () => {
  const ruleSet = makeActiveRuleSet();

  const pregnantBp = evaluateScreeningVisit(
    {
      visitClientEventUuid: "00000000-0000-4000-8000-000000003003",
      patient: { dateOfBirth: "1998-06-15", sex: "FEMALE", pregnancyStatus: "PREGNANT", gestationWeeks: 30 },
      recordedAtUtc: REF_TIME,
      originMode: "ONLINE",
      measurements: [meas("BP_SYSTOLIC", 142, "mmHg"), meas("BP_DIASTOLIC", 92, "mmHg")],
      symptoms: [],
      activityContext: RESTING,
    },
    { ruleSet, evaluationMode: "PRODUCTION_CLINICAL", evaluationSource: "SERVER", evaluatedAtUtc: REF_TIME }
  );
  assert.equal(pregnantBp.riskLevel, "ORANGE");
  assert.ok(pregnantBp.evidence.ruleIds.includes("MATERNAL_ELEVATED_BP_ESCALATION"));

  const olderAdultPostural = evaluateScreeningVisit(
    {
      visitClientEventUuid: "00000000-0000-4000-8000-000000003004",
      patient: { dateOfBirth: "1955-01-01", sex: "MALE" },
      recordedAtUtc: REF_TIME,
      originMode: "OFFLINE",
      measurements: [
        meas("BP_SYSTOLIC", 132, "mmHg", { bpPosture: "SITTING", measuredAtUtc: "2026-12-17T10:50:00Z" }),
        meas("BP_SYSTOLIC", 106, "mmHg", { bpPosture: "STANDING", isRepeatMeasurement: true, measuredAtUtc: REF_TIME }),
      ],
      symptoms: [{ symptomCode: "standing_dizziness", symptomLabel: "Dizziness on standing" }],
      activityContext: RESTING,
    },
    { ruleSet, evaluationMode: "PRODUCTION_CLINICAL", evaluationSource: "LOCAL_DEVICE", evaluatedAtUtc: REF_TIME }
  );
  assert.equal(olderAdultPostural.riskLevel, "ORANGE");
  assert.ok(olderAdultPostural.evidence.ruleIds.includes("OLDER_ADULT_POSTURAL_SYMPTOMATIC_DROP"));
});

test("Part 12: borderline SpO2 91% -> ORANGE; poor quality -> AMBER; invalid bounds rejected; historical rule version preserved", () => {
  const v1 = makeActiveRuleSet("v1.0.0");
  const v2 = makeActiveRuleSet("v2.0.0");

  const spo2Borderline = evaluateScreeningVisit(
    {
      visitClientEventUuid: "00000000-0000-4000-8000-000000003005",
      patient: { dateOfBirth: "1990-01-01", sex: "FEMALE" },
      recordedAtUtc: REF_TIME,
      originMode: "OFFLINE",
      measurements: [meas("SPO2", 91, "percent")],
      symptoms: [],
      activityContext: RESTING,
    },
    { ruleSet: v1, evaluationMode: "PRODUCTION_CLINICAL", evaluationSource: "LOCAL_DEVICE", evaluatedAtUtc: REF_TIME }
  );
  assert.equal(spo2Borderline.riskLevel, "ORANGE");
  assert.equal(spo2Borderline.evidence.ruleVersion, "v1.0.0");

  // Updating to v2 does not mutate prior visit evaluation artifact
  assert.notEqual(v1.checksumSha256, v2.checksumSha256);
  assert.equal(spo2Borderline.evidence.ruleVersion, "v1.0.0");
  assert.equal(spo2Borderline.evidence.ruleSetChecksum, v1.checksumSha256);

  const poorQuality = evaluateScreeningVisit(
    {
      visitClientEventUuid: "00000000-0000-4000-8000-000000003006",
      patient: { dateOfBirth: "1990-01-01", sex: "FEMALE" },
      recordedAtUtc: REF_TIME,
      originMode: "OFFLINE",
      measurements: [],
      symptoms: [],
      activityContext: { ...RESTING, measurement_quality: "POOR" },
    },
    { ruleSet: v2, evaluationMode: "PRODUCTION_CLINICAL", evaluationSource: "LOCAL_DEVICE", evaluatedAtUtc: REF_TIME }
  );
  assert.equal(poorQuality.riskLevel, "AMBER");
  assert.ok(poorQuality.evidence.ruleIds.includes("MEASUREMENT_QUALITY_SUBOPTIMAL"));

  assert.throws(
    () =>
      evaluateScreeningVisit(
        {
          visitClientEventUuid: "00000000-0000-4000-8000-000000003007",
          patient: { dateOfBirth: "1990-01-01", sex: "FEMALE" },
          recordedAtUtc: REF_TIME,
          originMode: "OFFLINE",
          measurements: [meas("SPO2", 125, "percent")],
          symptoms: [],
          activityContext: RESTING,
        },
        { ruleSet: v2, evaluationMode: "PRODUCTION_CLINICAL", evaluationSource: "LOCAL_DEVICE", evaluatedAtUtc: REF_TIME }
      ),
    RuleValidationError
  );
});
