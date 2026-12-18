import type {
  CreateDoctorAdviceInput,
  CreateDoctorVillageAssignmentInput,
  CreateHouseholdInput,
  CreateHouseholdMemberInput,
  CreateIndividualDoctorVisitRequestInput,
  CreateResponseTaskInput,
  MeasurementType,
  MeasurementUnit,
  RecordHealthVisitInput,
  SyncBatchSubmitInput,
} from "../contracts/apiContracts";
import type { ReferralStatus } from "../contracts/common";
import { ConflictError, ValidationError } from "../errors/databaseErrors";
import {
  assertIsoUtcTimestamp,
  assertNonEmptyString,
  assertUuid,
} from "./commonValidators";

/**
 * Allowed measurement units per vital type.
 * Validates structural unit compatibility without defining clinical risk thresholds.
 */
const ALLOWED_VITAL_UNITS: Record<MeasurementType, readonly MeasurementUnit[]> = {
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

const ALLOWED_REFERRAL_TRANSITIONS: Record<ReferralStatus, readonly ReferralStatus[]> = {
  NEW: ["REVIEWED", "REFERRED", "CANCELLED"],
  REVIEWED: ["REFERRED", "TREATED", "NEEDS_FOLLOW_UP", "CANCELLED"],
  REFERRED: ["TREATED", "NEEDS_FOLLOW_UP", "CANCELLED"],
  NEEDS_FOLLOW_UP: ["REVIEWED", "REFERRED", "TREATED", "CANCELLED"],
  TREATED: ["CLOSED", "NEEDS_FOLLOW_UP"],
  CANCELLED: ["CLOSED"],
  CLOSED: [],
};

const VALID_GENDERS = new Set(["FEMALE", "MALE", "OTHER", "UNDISCLOSED"] as const);
const VALID_ORIGIN_MODES = new Set(["OFFLINE", "ONLINE"] as const);
const VALID_RISK_LEVELS = new Set(["NORMAL", "WARNING", "CRITICAL"] as const);
const VALID_EVAL_SOURCES = new Set(["LOCAL_DEVICE", "SERVER"] as const);
const VALID_VITAL_SOURCES = new Set([
  "DEVICE_MANUAL",
  "DEVICE_BLUETOOTH",
  "SERVER_VERIFIED",
] as const);
const VALID_PRIORITIES = new Set(["LOW", "MEDIUM", "HIGH", "URGENT"] as const);
const VALID_TASK_TYPES = new Set([
  "DOCTOR_ASSIGNMENT",
  "MEDICAL_CAMP",
  "ADDITIONAL_SCREENING",
  "PHC_ESCALATION",
  "WATER_TESTING_REQUEST",
  "HEALTH_RESOURCE_COORDINATION",
  "CUSTOM_TASK",
] as const);
const VALID_SYNC_ENTITIES = new Set([
  "HOUSEHOLD",
  "HOUSEHOLD_MEMBER",
  "HEALTH_VISIT",
  "REFERRAL",
  "FOLLOW_UP",
] as const);

function assertAllowedValue<T extends string>(
  value: unknown,
  allowed: ReadonlySet<T>,
  fieldName: string
): T {
  if (typeof value !== "string" || !(allowed as ReadonlySet<string>).has(value)) {
    throw new ValidationError(`Invalid value for ${fieldName}.`, {
      [fieldName]: `Allowed values: ${Array.from(allowed).join(", ")}.`,
    });
  }
  return value as T;
}

export function validateCreateHouseholdInput(input: CreateHouseholdInput): CreateHouseholdInput {
  return {
    villageId: assertUuid(input.villageId, "villageId"),
    clientGeneratedUuid: input.clientGeneratedUuid
      ? assertUuid(input.clientGeneratedUuid, "clientGeneratedUuid")
      : undefined,
    householdLabel: assertNonEmptyString(input.householdLabel, "householdLabel", 80),
    headOfHouseholdName: assertNonEmptyString(
      input.headOfHouseholdName,
      "headOfHouseholdName",
      160
    ),
    minimalAddress: input.minimalAddress?.trim() || undefined,
  };
}

export function validateCreateHouseholdMemberInput(
  input: CreateHouseholdMemberInput
): CreateHouseholdMemberInput {
  const rawRecord = input as unknown as Record<string, unknown>;
  if ("aadhaar" in rawRecord || "aadhaarNumber" in rawRecord || "govtId" in rawRecord) {
    throw new ValidationError(
      "Government/Aadhaar identifiers are not permitted in the member schema.",
      { member: "Forbidden government ID field supplied." }
    );
  }

  const hasDob = typeof input.dateOfBirth === "string" && input.dateOfBirth.trim() !== "";
  const hasAge = typeof input.approxAgeYears === "number";

  if (!hasDob && !hasAge) {
    throw new ValidationError("Either dateOfBirth or approxAgeYears is required.", {
      approxAgeYears: "Provide dateOfBirth or approxAgeYears.",
    });
  }

  if (
    hasAge &&
    (!Number.isInteger(input.approxAgeYears) ||
      (input.approxAgeYears ?? -1) < 0 ||
      (input.approxAgeYears ?? 999) > 130)
  ) {
    throw new ValidationError("Invalid approxAgeYears.", {
      approxAgeYears: "Expected an integer between 0 and 130.",
    });
  }

  return {
    householdId: assertUuid(input.householdId, "householdId"),
    villageId: assertUuid(input.villageId, "villageId"),
    clientGeneratedUuid: input.clientGeneratedUuid
      ? assertUuid(input.clientGeneratedUuid, "clientGeneratedUuid")
      : undefined,
    fullName: assertNonEmptyString(input.fullName, "fullName", 160),
    dateOfBirth: hasDob ? input.dateOfBirth?.trim() : undefined,
    approxAgeYears: input.approxAgeYears,
    gender: assertAllowedValue(input.gender, VALID_GENDERS, "gender"),
    relationToHead: input.relationToHead?.trim() || undefined,
    minimalContactPhone: input.minimalContactPhone?.trim() || undefined,
  };
}

export function validateRecordHealthVisitInput(
  input: RecordHealthVisitInput
): RecordHealthVisitInput {
  const validatedVitals = input.vitals.map((vital, index) => {
    const allowedUnits = ALLOWED_VITAL_UNITS[vital.measurementType];
    if (!allowedUnits || !allowedUnits.includes(vital.unit)) {
      throw new ValidationError(`Invalid unit for ${vital.measurementType}.`, {
        [`vitals.${index}.unit`]: `Allowed units: ${allowedUnits?.join(", ") ?? "none"}.`,
      });
    }
    if (!Number.isFinite(vital.numericValue) || vital.numericValue < 0) {
      throw new ValidationError(`Invalid numericValue at vitals[${index}].`, {
        [`vitals.${index}.numericValue`]: "Must be a non-negative finite number.",
      });
    }
    return {
      ...vital,
      numericValue: Math.round(vital.numericValue * 100) / 100,
      measuredAtUtc: assertIsoUtcTimestamp(vital.measuredAtUtc, `vitals.${index}.measuredAtUtc`),
      source: assertAllowedValue(vital.source, VALID_VITAL_SOURCES, `vitals.${index}.source`),
    };
  });

  if (input.evaluation.reasons.length === 0 && input.evaluation.riskCategory !== "NORMAL") {
    throw new ValidationError(
      "Non-normal risk evaluations must include at least one explicit reason.",
      { "evaluation.reasons": "Provide rule-triggered reasons." }
    );
  }

  return {
    clientEventUuid: assertUuid(input.clientEventUuid, "clientEventUuid"),
    patientId: assertUuid(input.patientId, "patientId"),
    householdId: assertUuid(input.householdId, "householdId"),
    villageId: assertUuid(input.villageId, "villageId"),
    primaryCategoryCode: assertNonEmptyString(
      input.primaryCategoryCode,
      "primaryCategoryCode",
      48
    ),
    recordedAtUtc: assertIsoUtcTimestamp(input.recordedAtUtc, "recordedAtUtc"),
    originMode: assertAllowedValue(input.originMode, VALID_ORIGIN_MODES, "originMode"),
    syncBatchId: input.syncBatchId ? assertUuid(input.syncBatchId, "syncBatchId") : undefined,
    supersedesVisitId: input.supersedesVisitId
      ? assertUuid(input.supersedesVisitId, "supersedesVisitId")
      : undefined,
    vitals: validatedVitals,
    symptoms: input.symptoms.map((sym, index) => ({
      ...sym,
      symptomCode: assertNonEmptyString(sym.symptomCode, `symptoms.${index}.symptomCode`, 64),
      symptomLabel: assertNonEmptyString(
        sym.symptomLabel,
        `symptoms.${index}.symptomLabel`,
        120
      ),
    })),
    evaluation: {
      ...input.evaluation,
      ruleSetId: assertUuid(input.evaluation.ruleSetId, "evaluation.ruleSetId"),
      ruleVersion: assertNonEmptyString(input.evaluation.ruleVersion, "evaluation.ruleVersion", 48),
      riskCategory: assertAllowedValue(
        input.evaluation.riskCategory,
        VALID_RISK_LEVELS,
        "evaluation.riskCategory"
      ),
      evaluationSource: assertAllowedValue(
        input.evaluation.evaluationSource,
        VALID_EVAL_SOURCES,
        "evaluation.evaluationSource"
      ),
      evaluatedAtUtc: assertIsoUtcTimestamp(
        input.evaluation.evaluatedAtUtc,
        "evaluation.evaluatedAtUtc"
      ),
    },
  };
}

export function validateReferralTransition(
  currentStatus: ReferralStatus,
  nextStatus: ReferralStatus
): void {
  if (currentStatus === nextStatus) {
    return;
  }
  const allowed = ALLOWED_REFERRAL_TRANSITIONS[currentStatus] ?? [];
  if (!allowed.includes(nextStatus)) {
    throw new ConflictError(
      `Invalid referral status transition from ${currentStatus} to ${nextStatus}.`
    );
  }
}

export function validateDoctorAdviceInput(input: CreateDoctorAdviceInput): CreateDoctorAdviceInput {
  return {
    patientId: assertUuid(input.patientId, "patientId"),
    referralId: input.referralId ? assertUuid(input.referralId, "referralId") : undefined,
    targetAshaUserId: assertUuid(input.targetAshaUserId, "targetAshaUserId"),
    adviceText: assertNonEmptyString(input.adviceText, "adviceText", 2000),
    recommendRepeatScreening: Boolean(input.recommendRepeatScreening),
    recommendPhcAttendance: Boolean(input.recommendPhcAttendance),
    sendToAshaInbox: Boolean(input.sendToAshaInbox),
  };
}

export function validateDoctorVillageAssignmentInput(
  input: CreateDoctorVillageAssignmentInput
): CreateDoctorVillageAssignmentInput {
  return {
    villageId: assertUuid(input.villageId, "villageId"),
    phcId: assertUuid(input.phcId, "phcId"),
    doctorUserId: assertUuid(input.doctorUserId, "doctorUserId"),
    scheduledStartAtUtc: assertIsoUtcTimestamp(
      input.scheduledStartAtUtc,
      "scheduledStartAtUtc"
    ),
    scheduledEndAtUtc: input.scheduledEndAtUtc
      ? assertIsoUtcTimestamp(input.scheduledEndAtUtc, "scheduledEndAtUtc")
      : undefined,
    assignmentReason: assertNonEmptyString(input.assignmentReason, "assignmentReason", 500),
    priority: assertAllowedValue(input.priority, VALID_PRIORITIES, "priority"),
  };
}

export function validateIndividualDoctorVisitRequestInput(
  input: CreateIndividualDoctorVisitRequestInput
): CreateIndividualDoctorVisitRequestInput {
  return {
    patientId: assertUuid(input.patientId, "patientId"),
    villageId: assertUuid(input.villageId, "villageId"),
    referralId: input.referralId ? assertUuid(input.referralId, "referralId") : undefined,
    assignedDoctorId: input.assignedDoctorId
      ? assertUuid(input.assignedDoctorId, "assignedDoctorId")
      : undefined,
    reasonForException: assertNonEmptyString(
      input.reasonForException,
      "reasonForException",
      1000
    ),
    cannotTravelJustification: assertNonEmptyString(
      input.cannotTravelJustification,
      "cannotTravelJustification",
      1000
    ),
    urgency: assertAllowedValue(input.urgency, VALID_PRIORITIES, "urgency"),
    scheduledVisitAtUtc: input.scheduledVisitAtUtc
      ? assertIsoUtcTimestamp(input.scheduledVisitAtUtc, "scheduledVisitAtUtc")
      : undefined,
  };
}

export function validateResponseTaskInput(input: CreateResponseTaskInput): CreateResponseTaskInput {
  return {
    villageId: assertUuid(input.villageId, "villageId"),
    outbreakAnalysisId: input.outbreakAnalysisId
      ? assertUuid(input.outbreakAnalysisId, "outbreakAnalysisId")
      : undefined,
    relatedReferralId: input.relatedReferralId
      ? assertUuid(input.relatedReferralId, "relatedReferralId")
      : undefined,
    taskType: assertAllowedValue(input.taskType, VALID_TASK_TYPES, "taskType"),
    title: assertNonEmptyString(input.title, "title", 180),
    description: assertNonEmptyString(input.description, "description", 2000),
    ownerUserId: input.ownerUserId ? assertUuid(input.ownerUserId, "ownerUserId") : undefined,
    priority: assertAllowedValue(input.priority, VALID_PRIORITIES, "priority"),
    dueAtUtc: input.dueAtUtc ? assertIsoUtcTimestamp(input.dueAtUtc, "dueAtUtc") : undefined,
  };
}

export function validateSyncBatchSubmitInput(input: SyncBatchSubmitInput): SyncBatchSubmitInput {
  if (!Array.isArray(input.items) || input.items.length === 0 || input.items.length > 50) {
    throw new ValidationError("Sync batch must contain between 1 and 50 items.", {
      items: "Expected 1 to 50 bounded sync items per batch.",
    });
  }

  return {
    clientBatchUuid: assertUuid(input.clientBatchUuid, "clientBatchUuid"),
    deviceUuid: assertUuid(input.deviceUuid, "deviceUuid"),
    clientAppVersion: assertNonEmptyString(input.clientAppVersion, "clientAppVersion", 48),
    batchCreatedAtUtc: assertIsoUtcTimestamp(input.batchCreatedAtUtc, "batchCreatedAtUtc"),
    items: input.items.map((item, idx) => ({
      clientEventUuid: assertUuid(item.clientEventUuid, `items.${idx}.clientEventUuid`),
      entityType: assertAllowedValue(
        item.entityType,
        VALID_SYNC_ENTITIES,
        `items.${idx}.entityType`
      ),
      payload: item.payload,
    })),
  };
}
