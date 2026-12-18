import assert from "node:assert/strict";
import test from "node:test";
import {
  ManualAgeGroupError,
  RuleValidationError,
  UnitMismatchError,
  convertGlucoseToMgDl,
  convertTemperatureToCelsius,
  mapScreeningRiskToLegacy,
  maxScreeningRiskLevel,
  validateScreeningVisitInput,
} from "../src";

const BASE_ACTIVITY = {
  recent_activity: "RESTING" as const,
  recent_heat_exposure: "NONE" as const,
  minutes_since_activity: null,
  resting_before_measurement: true,
  symptoms_during_activity: [] as const,
  measurement_quality: "GOOD" as const,
  repeat_measurement_available: false,
  repeat_measurement_time: null,
};

test("validateScreeningVisitInput validates typed units and preserves original & repeat values", () => {
  const validated = validateScreeningVisitInput({
    visitClientEventUuid: "00000000-0000-4000-8000-000000000201",
    patient: {
      dateOfBirth: "1980-05-10",
      sex: "FEMALE",
    },
    recordedAtUtc: "2026-12-17T10:00:00Z",
    originMode: "OFFLINE",
    measurements: [
      {
        measurementId: "00000000-0000-4000-8000-000000000301",
        measurementType: "TEMPERATURE",
        numericValue: 101.3,
        unit: "degF",
        measuredAtUtc: "2026-12-17T09:50:00Z",
        source: "DEVICE_MANUAL",
        isRepeatMeasurement: false,
        temperatureMethod: "ORAL",
      },
      {
        measurementId: "00000000-0000-4000-8000-000000000302",
        measurementType: "BP_SYSTOLIC",
        numericValue: 146,
        unit: "mmHg",
        measuredAtUtc: "2026-12-17T09:55:00Z",
        source: "DEVICE_MANUAL",
        isRepeatMeasurement: true,
        supersedesMeasurementId: "00000000-0000-4000-8000-000000000300",
        bpPosture: "SITTING",
      },
    ],
    symptoms: [
      {
        symptomCode: "fever",
        symptomLabel: "Fever",
        severity: "MODERATE",
        durationDays: 2,
      },
    ],
    activityContext: BASE_ACTIVITY,
  });

  assert.equal(validated.ageProfile.ageGroup, "ADULT_MIDDLE");
  assert.equal(validated.measurements[0]?.numericValue, 101.3);
  assert.equal(validated.measurements[0]?.unit, "degF");
  assert.equal(convertTemperatureToCelsius(101.3, "degF"), 38.5);
  assert.equal(convertGlucoseToMgDl(10, "mmol/L"), 180.18);
});

test("validateScreeningVisitInput rejects wrong measurement units and unit swaps", () => {
  assert.throws(
    () =>
      validateScreeningVisitInput({
        visitClientEventUuid: "00000000-0000-4000-8000-000000000202",
        patient: { dateOfBirth: "1990-01-01", sex: "MALE" },
        recordedAtUtc: "2026-12-17T10:00:00Z",
        originMode: "OFFLINE",
        measurements: [
          {
            measurementType: "BP_SYSTOLIC",
            numericValue: 130,
            unit: "degC",
            measuredAtUtc: "2026-12-17T10:00:00Z",
            source: "DEVICE_MANUAL",
            isRepeatMeasurement: false,
          },
        ],
        symptoms: [],
        activityContext: BASE_ACTIVITY,
      }),
    UnitMismatchError
  );

  assert.throws(
    () =>
      validateScreeningVisitInput({
        visitClientEventUuid: "00000000-0000-4000-8000-000000000203",
        patient: { dateOfBirth: "1990-01-01", sex: "MALE" },
        recordedAtUtc: "2026-12-17T10:00:00Z",
        originMode: "OFFLINE",
        measurements: [
          {
            measurementType: "TEMPERATURE",
            numericValue: 101.4,
            unit: "degC",
            measuredAtUtc: "2026-12-17T10:00:00Z",
            source: "DEVICE_MANUAL",
            isRepeatMeasurement: false,
          },
        ],
        symptoms: [],
        activityContext: BASE_ACTIVITY,
      }),
    UnitMismatchError
  );
});

test("validateScreeningVisitInput blocks activity numeric compensation, repeat without timestamp, Aadhaar, and manual ageGroup", () => {
  assert.throws(
    () =>
      validateScreeningVisitInput({
        visitClientEventUuid: "00000000-0000-4000-8000-000000000204",
        patient: { dateOfBirth: "1990-01-01", sex: "MALE" },
        recordedAtUtc: "2026-12-17T10:00:00Z",
        originMode: "OFFLINE",
        measurements: [
          {
            measurementType: "BP_SYSTOLIC",
            numericValue: 150,
            unit: "mmHg",
            measuredAtUtc: "2026-12-17T10:00:00Z",
            source: "DEVICE_MANUAL",
            isRepeatMeasurement: false,
            activityAdjustment: -10,
          } as never,
        ],
        symptoms: [],
        activityContext: BASE_ACTIVITY,
      }),
    RuleValidationError
  );

  assert.throws(
    () =>
      validateScreeningVisitInput({
        visitClientEventUuid: "00000000-0000-4000-8000-000000000205",
        patient: { dateOfBirth: "1990-01-01", sex: "MALE" },
        recordedAtUtc: "2026-12-17T10:00:00Z",
        originMode: "OFFLINE",
        measurements: [],
        symptoms: [],
        activityContext: {
          ...BASE_ACTIVITY,
          repeat_measurement_available: true,
          repeat_measurement_time: null,
        },
      }),
    RuleValidationError
  );

  assert.throws(
    () =>
      validateScreeningVisitInput({
        visitClientEventUuid: "00000000-0000-4000-8000-000000000206",
        patient: { dateOfBirth: "1990-01-01", sex: "FEMALE", aadhaar: "0000-0000-0000" } as never,
        recordedAtUtc: "2026-12-17T10:00:00Z",
        originMode: "OFFLINE",
        measurements: [],
        symptoms: [],
        activityContext: BASE_ACTIVITY,
      }),
    RuleValidationError
  );

  assert.throws(
    () =>
      validateScreeningVisitInput({
        visitClientEventUuid: "00000000-0000-4000-8000-000000000207",
        patient: { dateOfBirth: "1990-01-01", sex: "FEMALE" },
        ageGroup: "OLDER_ADULT",
        recordedAtUtc: "2026-12-17T10:00:00Z",
        originMode: "OFFLINE",
        measurements: [],
        symptoms: [],
        activityContext: BASE_ACTIVITY,
      } as never),
    ManualAgeGroupError
  );

  assert.equal(mapScreeningRiskToLegacy("GREEN"), "NORMAL");
  assert.equal(mapScreeningRiskToLegacy("AMBER"), "WARNING");
  assert.equal(mapScreeningRiskToLegacy("ORANGE"), "WARNING");
  assert.equal(mapScreeningRiskToLegacy("RED"), "CRITICAL");
  assert.equal(maxScreeningRiskLevel("AMBER", "RED"), "RED");
});
