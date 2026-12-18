import { resolvePatientAgeProfile } from "../age/ageResolver";
import { ManualAgeGroupError, RuleValidationError, UnitMismatchError } from "../errors";
import type {
  ActivityContext,
  ActivitySymptomCode,
  BpPosture,
  ChildObservationState,
  GlucoseFastingStatus,
  HeatExposureLevel,
  MeasurementQuality,
  MeasurementSource,
  MeasurementType,
  MeasurementUnit,
  PulseRhythm,
  RecentActivityType,
  ScreeningMeasurement,
  ScreeningSymptom,
  ScreeningVisitInput,
  SymptomSeverity,
  TemperatureMethod,
  ValidatedScreeningVisit,
} from "../models/clinicalData";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const ALLOWED_UNITS_BY_MEASUREMENT: Record<
  MeasurementType,
  readonly MeasurementUnit[]
> = {
  BP_SYSTOLIC: ["mmHg"],
  BP_DIASTOLIC: ["mmHg"],
  TEMPERATURE: ["degC", "degF"],
  BLOOD_SUGAR: ["mg/dL", "mmol/L"],
  SPO2: ["percent"],
  WEIGHT: ["kg"],
  HEIGHT: ["cm"],
  PULSE_RATE: ["bpm"],
  RESPIRATORY_RATE: ["breaths/min"],
  MUAC: ["cm"],
};

interface PlausibleRange {
  min: number;
  max: number;
}

const PLAUSIBLE_BOUNDS_BY_UNIT: Record<string, PlausibleRange> = {
  "BP_SYSTOLIC:mmHg": { min: 30, max: 320 },
  "BP_DIASTOLIC:mmHg": { min: 20, max: 220 },
  "TEMPERATURE:degC": { min: 25, max: 45 },
  "TEMPERATURE:degF": { min: 77, max: 113 },
  "BLOOD_SUGAR:mg/dL": { min: 10, max: 1500 },
  "BLOOD_SUGAR:mmol/L": { min: 0.5, max: 85 },
  "SPO2:percent": { min: 20, max: 100 },
  "WEIGHT:kg": { min: 0.3, max: 350 },
  "HEIGHT:cm": { min: 25, max: 250 },
  "PULSE_RATE:bpm": { min: 20, max: 300 },
  "RESPIRATORY_RATE:breaths/min": { min: 4, max: 140 },
  "MUAC:cm": { min: 5, max: 60 },
};

const VALID_SOURCES = new Set<MeasurementSource>([
  "DEVICE_MANUAL",
  "DEVICE_BLUETOOTH",
  "SERVER_VERIFIED",
]);

const VALID_TEMP_METHODS = new Set<TemperatureMethod>([
  "AXILLARY",
  "ORAL",
  "TYMPANIC",
  "TEMPORAL_NON_CONTACT",
  "UNKNOWN",
]);

const VALID_BP_POSTURES = new Set<BpPosture>(["SITTING", "LYING", "STANDING", "UNKNOWN"]);

const VALID_GLUCOSE_STATUSES = new Set<GlucoseFastingStatus>([
  "FASTING",
  "RANDOM",
  "POST_MEAL",
  "UNKNOWN",
]);

const VALID_CHILD_STATES = new Set<ChildObservationState>([
  "CALM",
  "CRYING",
  "SLEEPING",
  "ACTIVE",
  "UNKNOWN",
]);

const VALID_PULSE_RHYTHMS = new Set<PulseRhythm>(["REGULAR", "IRREGULAR", "UNKNOWN"]);

const VALID_RECENT_ACTIVITIES = new Set<RecentActivityType>([
  "RESTING",
  "WALKING",
  "FAST_WALKING",
  "FARM_WORK",
  "HEAVY_LIFTING",
  "EXERCISE",
  "OTHER",
]);

const VALID_HEAT_EXPOSURE = new Set<HeatExposureLevel>([
  "NONE",
  "MILD",
  "PROLONGED",
  "EXTREME",
]);

const VALID_QUALITY = new Set<MeasurementQuality>([
  "GOOD",
  "QUESTIONABLE",
  "POOR",
  "UNABLE_TO_MEASURE",
]);

const VALID_ACTIVITY_SYMPTOMS = new Set<ActivitySymptomCode>([
  "DIZZINESS",
  "HEADACHE",
  "WEAKNESS",
  "MUSCLE_CRAMPS",
  "EXCESSIVE_SWEATING",
  "NAUSEA_VOMITING",
  "BREATHLESSNESS",
  "CHEST_PAIN",
  "CONFUSION_OR_COLLAPSE",
]);

const VALID_SYMPTOM_SEVERITY = new Set<SymptomSeverity>([
  "MILD",
  "MODERATE",
  "SEVERE",
  "DANGER_SIGN",
]);

function assertAllowed<T extends string>(
  val: unknown,
  allowed: ReadonlySet<T>,
  fieldName: string
): T {
  if (typeof val !== "string" || !(allowed as ReadonlySet<string>).has(val)) {
    throw new RuleValidationError(`Invalid value for ${fieldName}.`, {
      [fieldName]: `Allowed values: ${Array.from(allowed).join(", ")}.`,
    });
  }
  return val as T;
}

function assertIsoUtc(value: unknown, fieldName: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new RuleValidationError(`Missing UTC timestamp for ${fieldName}.`, {
      [fieldName]: "Expected ISO-8601 UTC timestamp.",
    });
  }
  const ms = Date.parse(value);
  if (Number.isNaN(ms)) {
    throw new RuleValidationError(`Invalid timestamp for ${fieldName}.`, {
      [fieldName]: "Expected valid ISO-8601 timestamp.",
    });
  }
  return new Date(ms).toISOString();
}

function assertUuid(value: unknown, fieldName: string): string {
  if (typeof value !== "string" || !UUID_REGEX.test(value.trim())) {
    throw new RuleValidationError(`Invalid UUID for ${fieldName}.`, {
      [fieldName]: "Expected valid UUID.",
    });
  }
  return value.trim().toLowerCase();
}

function assertNonEmpty(value: unknown, fieldName: string, maxLength = 200): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new RuleValidationError(`${fieldName} is required.`, {
      [fieldName]: "Must be a non-empty string.",
    });
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    throw new RuleValidationError(`${fieldName} exceeds maximum length (${maxLength}).`, {
      [fieldName]: `Max length ${maxLength}.`,
    });
  }
  return trimmed;
}

/**
 * Converts °C/°F to °C for rule comparison ONLY; callers must preserve the
 * original recorded measurement value and unit unmodified.
 */
export function convertTemperatureToCelsius(value: number, unit: "degC" | "degF"): number {
  if (unit === "degC") {
    return Math.round(value * 100) / 100;
  }
  return Math.round((((value - 32) * 5) / 9) * 100) / 100;
}

/**
 * Converts blood glucose to mg/dL for rule comparison ONLY; callers preserve
 * the original value and unit unmodified.
 */
export function convertGlucoseToMgDl(value: number, unit: "mg/dL" | "mmol/L"): number {
  if (unit === "mg/dL") {
    return Math.round(value * 100) / 100;
  }
  return Math.round(value * 18.0182 * 100) / 100;
}

export function validateMeasurement(
  input: ScreeningMeasurement,
  index = 0
): ScreeningMeasurement {
  const prefix = `measurements[${index}]`;

  const raw = input as unknown as Record<string, unknown>;
  if ("activityAdjustment" in raw || "activityCompensation" in raw || "adjustedValue" in raw) {
    throw new RuleValidationError(
      "Mathematical activity compensation on measurements is forbidden.",
      { [prefix]: "Do not adjust measurements mathematically for physical activity." }
    );
  }

  const allowedUnits = ALLOWED_UNITS_BY_MEASUREMENT[input.measurementType];
  if (!allowedUnits) {
    throw new RuleValidationError(`Unsupported measurementType: ${String(input.measurementType)}`, {
      [`${prefix}.measurementType`]: "Unsupported measurement type.",
    });
  }

  if (!allowedUnits.includes(input.unit)) {
    throw new UnitMismatchError(
      `Invalid unit '${String(input.unit)}' for ${input.measurementType}.`,
      {
        [`${prefix}.unit`]: `Allowed units: ${allowedUnits.join(", ")}.`,
      }
    );
  }

  if (typeof input.numericValue !== "number" || !Number.isFinite(input.numericValue)) {
    throw new RuleValidationError(`Invalid numericValue at ${prefix}.`, {
      [`${prefix}.numericValue`]: "Must be a finite number.",
    });
  }

  const bounds = PLAUSIBLE_BOUNDS_BY_UNIT[`${input.measurementType}:${input.unit}`];
  if (bounds && (input.numericValue < bounds.min || input.numericValue > bounds.max)) {
    // Detect probable degC vs degF unit swap clearly
    if (
      input.measurementType === "TEMPERATURE" &&
      input.unit === "degC" &&
      input.numericValue >= 85 &&
      input.numericValue <= 113
    ) {
      throw new UnitMismatchError(
        `Temperature ${input.numericValue} appears to be in degF but was submitted with unit degC.`,
        { [`${prefix}.unit`]: "Verify unit degC vs degF." }
      );
    }
    if (
      input.measurementType === "TEMPERATURE" &&
      input.unit === "degF" &&
      input.numericValue >= 25 &&
      input.numericValue <= 45
    ) {
      throw new UnitMismatchError(
        `Temperature ${input.numericValue} appears to be in degC but was submitted with unit degF.`,
        { [`${prefix}.unit`]: "Verify unit degF vs degC." }
      );
    }

    throw new RuleValidationError(
      `Value ${input.numericValue} ${input.unit} for ${input.measurementType} is outside plausible physical measurement bounds (${bounds.min}–${bounds.max}).`,
      { [`${prefix}.numericValue`]: "Outside plausible measurement bounds." }
    );
  }

  if (input.hoursSinceLastMeal !== undefined) {
    if (!Number.isFinite(input.hoursSinceLastMeal) || input.hoursSinceLastMeal < 0 || input.hoursSinceLastMeal > 72) {
      throw new RuleValidationError(`Invalid hoursSinceLastMeal at ${prefix}.`, {
        [`${prefix}.hoursSinceLastMeal`]: "Expected 0 to 72 hours.",
      });
    }
  }

  if (input.spo2AltitudeMeters !== undefined) {
    if (!Number.isFinite(input.spo2AltitudeMeters) || input.spo2AltitudeMeters < -500 || input.spo2AltitudeMeters > 6500) {
      throw new RuleValidationError(`Invalid spo2AltitudeMeters at ${prefix}.`, {
        [`${prefix}.spo2AltitudeMeters`]: "Expected -500 to 6500 meters.",
      });
    }
  }

  return {
    ...input,
    measurementId: input.measurementId ? assertUuid(input.measurementId, `${prefix}.measurementId`) : undefined,
    supersedesMeasurementId: input.supersedesMeasurementId
      ? assertUuid(input.supersedesMeasurementId, `${prefix}.supersedesMeasurementId`)
      : undefined,
    numericValue: Math.round(input.numericValue * 100) / 100,
    measuredAtUtc: assertIsoUtc(input.measuredAtUtc, `${prefix}.measuredAtUtc`),
    source: assertAllowed(input.source, VALID_SOURCES, `${prefix}.source`),
    isRepeatMeasurement: Boolean(input.isRepeatMeasurement),
    temperatureMethod: input.temperatureMethod
      ? assertAllowed(input.temperatureMethod, VALID_TEMP_METHODS, `${prefix}.temperatureMethod`)
      : undefined,
    bpPosture: input.bpPosture
      ? assertAllowed(input.bpPosture, VALID_BP_POSTURES, `${prefix}.bpPosture`)
      : undefined,
    glucoseFastingStatus: input.glucoseFastingStatus
      ? assertAllowed(
          input.glucoseFastingStatus,
          VALID_GLUCOSE_STATUSES,
          `${prefix}.glucoseFastingStatus`
        )
      : undefined,
    respiratoryChildState: input.respiratoryChildState
      ? assertAllowed(
          input.respiratoryChildState,
          VALID_CHILD_STATES,
          `${prefix}.respiratoryChildState`
        )
      : undefined,
    pulseRhythm: input.pulseRhythm
      ? assertAllowed(input.pulseRhythm, VALID_PULSE_RHYTHMS, `${prefix}.pulseRhythm`)
      : undefined,
  };
}

export function validateActivityContext(input: ActivityContext): ActivityContext {
  const recentActivity = assertAllowed(
    input.recent_activity,
    VALID_RECENT_ACTIVITIES,
    "activityContext.recent_activity"
  );
  const heatExposure = assertAllowed(
    input.recent_heat_exposure,
    VALID_HEAT_EXPOSURE,
    "activityContext.recent_heat_exposure"
  );
  const quality = assertAllowed(
    input.measurement_quality,
    VALID_QUALITY,
    "activityContext.measurement_quality"
  );

  if (input.minutes_since_activity !== null) {
    if (
      typeof input.minutes_since_activity !== "number" ||
      !Number.isFinite(input.minutes_since_activity) ||
      input.minutes_since_activity < 0 ||
      input.minutes_since_activity > 1440
    ) {
      throw new RuleValidationError("Invalid activityContext.minutes_since_activity.", {
        "activityContext.minutes_since_activity": "Expected null or 0 to 1440 minutes.",
      });
    }
  }

  const symptomsDuringActivity = (input.symptoms_during_activity ?? []).map((sym, idx) =>
    assertAllowed(
      sym,
      VALID_ACTIVITY_SYMPTOMS,
      `activityContext.symptoms_during_activity[${idx}]`
    )
  );

  let repeatTime: string | null = null;
  if (input.repeat_measurement_time !== null) {
    repeatTime = assertIsoUtc(
      input.repeat_measurement_time,
      "activityContext.repeat_measurement_time"
    );
  }
  if (input.repeat_measurement_available && !repeatTime) {
    throw new RuleValidationError(
      "repeat_measurement_time is required when repeat_measurement_available is true.",
      {
        "activityContext.repeat_measurement_time":
          "Provide UTC timestamp for the repeat measurement.",
      }
    );
  }

  return {
    recent_activity: recentActivity,
    recent_heat_exposure: heatExposure,
    minutes_since_activity: input.minutes_since_activity,
    resting_before_measurement: Boolean(input.resting_before_measurement),
    symptoms_during_activity: symptomsDuringActivity,
    measurement_quality: quality,
    repeat_measurement_available: Boolean(input.repeat_measurement_available),
    repeat_measurement_time: repeatTime,
  };
}

export function validateScreeningSymptom(
  input: ScreeningSymptom,
  index = 0
): ScreeningSymptom {
  const prefix = `symptoms[${index}]`;
  if (input.durationDays !== undefined) {
    if (!Number.isInteger(input.durationDays) || input.durationDays < 0 || input.durationDays > 3650) {
      throw new RuleValidationError(`Invalid durationDays at ${prefix}.`, {
        [`${prefix}.durationDays`]: "Expected non-negative integer <= 3650.",
      });
    }
  }
  return {
    symptomCode: assertNonEmpty(input.symptomCode, `${prefix}.symptomCode`, 64),
    symptomLabel: assertNonEmpty(input.symptomLabel, `${prefix}.symptomLabel`, 160),
    severity: input.severity
      ? assertAllowed(input.severity, VALID_SYMPTOM_SEVERITY, `${prefix}.severity`)
      : undefined,
    durationDays: input.durationDays,
    reportedByCaregiver:
      input.reportedByCaregiver !== undefined ? Boolean(input.reportedByCaregiver) : undefined,
  };
}

/**
 * Validates complete screening visit input (UUIDs, patient age auto-resolution,
 * typed measurements & units, activity context, symptoms, and safety guards).
 */
export function validateScreeningVisitInput(
  input: ScreeningVisitInput
): ValidatedScreeningVisit {
  const raw = input as unknown as Record<string, unknown>;
  if ("ageGroup" in raw || "manualAgeGroup" in raw) {
    throw new ManualAgeGroupError();
  }

  const rawPatient = input.patient as unknown as Record<string, unknown>;
  if ("aadhaar" in rawPatient || "aadhaarNumber" in rawPatient || "govtId" in rawPatient) {
    throw new RuleValidationError(
      "Government/Aadhaar identifiers are forbidden in screening rule inputs.",
      { patient: "Forbidden government ID field supplied." }
    );
  }

  const recordedAtUtc = assertIsoUtc(input.recordedAtUtc, "recordedAtUtc");
  const ageProfile = resolvePatientAgeProfile({
    ...input.patient,
    referenceDateUtc: input.patient.referenceDateUtc ?? recordedAtUtc,
  });

  if (input.originMode !== "OFFLINE" && input.originMode !== "ONLINE") {
    throw new RuleValidationError("Invalid originMode; expected OFFLINE or ONLINE.", {
      originMode: "Expected OFFLINE or ONLINE.",
    });
  }

  const measurements = input.measurements.map((m, i) => validateMeasurement(m, i));
  const symptoms = input.symptoms.map((s, i) => validateScreeningSymptom(s, i));
  const activityContext = validateActivityContext(input.activityContext);

  return {
    visitClientEventUuid: assertUuid(input.visitClientEventUuid, "visitClientEventUuid"),
    ageProfile,
    recordedAtUtc,
    originMode: input.originMode,
    measurements,
    symptoms,
    activityContext,
    knownChronicConditions: (input.knownChronicConditions ?? [])
      .map((c) => c.trim())
      .filter((c) => c.length > 0),
  };
}
