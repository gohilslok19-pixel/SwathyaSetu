import type { PatientAgeInput, PatientAgeProfile } from "./age";

export type MeasurementType =
  | "BP_SYSTOLIC"
  | "BP_DIASTOLIC"
  | "TEMPERATURE"
  | "BLOOD_SUGAR"
  | "SPO2"
  | "WEIGHT"
  | "HEIGHT"
  | "PULSE_RATE"
  | "RESPIRATORY_RATE"
  | "MUAC";

export type MeasurementUnit =
  | "mmHg"
  | "degC"
  | "degF"
  | "mg/dL"
  | "mmol/L"
  | "percent"
  | "kg"
  | "cm"
  | "bpm"
  | "breaths/min";

export type MeasurementSource = "DEVICE_MANUAL" | "DEVICE_BLUETOOTH" | "SERVER_VERIFIED";

export type TemperatureMethod =
  | "AXILLARY"
  | "ORAL"
  | "TYMPANIC"
  | "TEMPORAL_NON_CONTACT"
  | "UNKNOWN";

export type BpPosture = "SITTING" | "LYING" | "STANDING" | "UNKNOWN";

export type GlucoseFastingStatus = "FASTING" | "RANDOM" | "POST_MEAL" | "UNKNOWN";

export type ChildObservationState = "CALM" | "CRYING" | "SLEEPING" | "ACTIVE" | "UNKNOWN";

export type PulseRhythm = "REGULAR" | "IRREGULAR" | "UNKNOWN";

export interface ScreeningMeasurement {
  measurementId?: string;
  measurementType: MeasurementType;
  numericValue: number;
  unit: MeasurementUnit;
  measuredAtUtc: string;
  source: MeasurementSource;
  isRepeatMeasurement: boolean;
  supersedesMeasurementId?: string;
  temperatureMethod?: TemperatureMethod;
  bpPosture?: BpPosture;
  glucoseFastingStatus?: GlucoseFastingStatus;
  hoursSinceLastMeal?: number;
  glucoseDeviceType?: string;
  respiratoryCountedFullMinute?: boolean;
  respiratoryChildState?: ChildObservationState;
  pulseRhythm?: PulseRhythm;
  spo2ChronicRespiratoryContext?: boolean;
  spo2AltitudeMeters?: number;
}

export type RecentActivityType =
  | "RESTING"
  | "WALKING"
  | "FAST_WALKING"
  | "FARM_WORK"
  | "HEAVY_LIFTING"
  | "EXERCISE"
  | "OTHER";

export type HeatExposureLevel = "NONE" | "MILD" | "PROLONGED" | "EXTREME";

export type MeasurementQuality = "GOOD" | "QUESTIONABLE" | "POOR" | "UNABLE_TO_MEASURE";

export type ActivitySymptomCode =
  | "DIZZINESS"
  | "HEADACHE"
  | "WEAKNESS"
  | "MUSCLE_CRAMPS"
  | "EXCESSIVE_SWEATING"
  | "NAUSEA_VOMITING"
  | "BREATHLESSNESS"
  | "CHEST_PAIN"
  | "CONFUSION_OR_COLLAPSE";

export interface ActivityContext {
  recent_activity: RecentActivityType;
  recent_heat_exposure: HeatExposureLevel;
  minutes_since_activity: number | null;
  resting_before_measurement: boolean;
  symptoms_during_activity: readonly ActivitySymptomCode[];
  measurement_quality: MeasurementQuality;
  repeat_measurement_available: boolean;
  repeat_measurement_time: string | null;
}

export type SymptomSeverity = "MILD" | "MODERATE" | "SEVERE" | "DANGER_SIGN";

export interface ScreeningSymptom {
  symptomCode: string;
  symptomLabel: string;
  severity?: SymptomSeverity;
  durationDays?: number;
  reportedByCaregiver?: boolean;
}

export interface ScreeningVisitInput {
  visitClientEventUuid: string;
  patient: PatientAgeInput;
  recordedAtUtc: string;
  originMode: "OFFLINE" | "ONLINE";
  measurements: readonly ScreeningMeasurement[];
  symptoms: readonly ScreeningSymptom[];
  activityContext: ActivityContext;
  /** Optional patient flags that do not modify risk directly without clinical rules */
  knownChronicConditions?: readonly string[];
}

export interface ValidatedScreeningVisit {
  visitClientEventUuid: string;
  ageProfile: PatientAgeProfile;
  recordedAtUtc: string;
  originMode: "OFFLINE" | "ONLINE";
  measurements: ScreeningMeasurement[];
  symptoms: ScreeningSymptom[];
  activityContext: ActivityContext;
  knownChronicConditions: string[];
}
