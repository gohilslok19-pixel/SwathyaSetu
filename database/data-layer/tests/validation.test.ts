import assert from "node:assert/strict";
import test from "node:test";
import { ConflictError, ValidationError } from "../src/errors/databaseErrors";
import { assertUuid, normalizePagination } from "../src/validation/commonValidators";
import {
  validateCreateHouseholdMemberInput,
  validateIndividualDoctorVisitRequestInput,
  validateRecordHealthVisitInput,
  validateReferralTransition,
  validateSyncBatchSubmitInput,
} from "../src/validation/domainValidators";

const UUID_1 = "00000000-0000-4000-8000-000000000001";
const UUID_2 = "00000000-0000-4000-8000-000000000002";
const UUID_3 = "00000000-0000-4000-8000-000000000003";
const UUID_4 = "00000000-0000-4000-8000-000000000004";

test("assertUuid and normalizePagination enforce safe bounds", () => {
  assert.equal(assertUuid(` ${UUID_1.toUpperCase()} `, "id"), UUID_1);
  assert.throws(() => assertUuid("not-a-uuid", "id"), ValidationError);

  assert.deepEqual(normalizePagination(), { page: 1, pageSize: 20 });
  assert.throws(() => normalizePagination({ page: 0, pageSize: 20 }), ValidationError);
  assert.throws(() => normalizePagination({ page: 1, pageSize: 101 }), ValidationError);
});

test("validateCreateHouseholdMemberInput blocks Aadhaar fields and missing age/DOB", () => {
  assert.throws(
    () =>
      validateCreateHouseholdMemberInput({
        householdId: UUID_1,
        villageId: UUID_2,
        fullName: "Demo Person",
        approxAgeYears: 30,
        gender: "FEMALE",
        aadhaar: "0000-0000-0000",
      } as never),
    ValidationError
  );

  assert.throws(
    () =>
      validateCreateHouseholdMemberInput({
        householdId: UUID_1,
        villageId: UUID_2,
        fullName: "Demo Person",
        gender: "FEMALE",
      }),
    ValidationError
  );

  const valid = validateCreateHouseholdMemberInput({
    householdId: UUID_1,
    villageId: UUID_2,
    fullName: "Demo Person",
    approxAgeYears: 30,
    gender: "FEMALE",
  });
  assert.equal(valid.approxAgeYears, 30);

  assert.throws(
    () =>
      validateCreateHouseholdMemberInput({
        householdId: UUID_1,
        villageId: UUID_2,
        fullName: "Demo Person",
        approxAgeYears: 30,
        gender: "INVALID_ENUM" as never,
      }),
    ValidationError
  );
});

test("validateRecordHealthVisitInput enforces typed units and non-normal reasons", () => {
  assert.throws(
    () =>
      validateRecordHealthVisitInput({
        clientEventUuid: UUID_1,
        patientId: UUID_2,
        householdId: UUID_3,
        villageId: UUID_4,
        primaryCategoryCode: "GENERAL",
        recordedAtUtc: "2026-12-16T10:00:00Z",
        originMode: "OFFLINE",
        vitals: [
          {
            measurementType: "BP_SYSTOLIC",
            numericValue: 120,
            unit: "degC",
            measuredAtUtc: "2026-12-16T10:00:00Z",
            source: "DEVICE_MANUAL",
          },
        ],
        symptoms: [],
        evaluation: {
          ruleSetId: UUID_1,
          ruleVersion: "placeholder-v0",
          riskCategory: "NORMAL",
          evaluationSource: "LOCAL_DEVICE",
          evaluatedAtUtc: "2026-12-16T10:00:00Z",
          reasons: [],
        },
      }),
    ValidationError
  );

  assert.throws(
    () =>
      validateRecordHealthVisitInput({
        clientEventUuid: UUID_1,
        patientId: UUID_2,
        householdId: UUID_3,
        villageId: UUID_4,
        primaryCategoryCode: "GENERAL",
        recordedAtUtc: "2026-12-16T10:00:00Z",
        originMode: "OFFLINE",
        vitals: [],
        symptoms: [],
        evaluation: {
          ruleSetId: UUID_1,
          ruleVersion: "placeholder-v0",
          riskCategory: "CRITICAL",
          evaluationSource: "LOCAL_DEVICE",
          evaluatedAtUtc: "2026-12-16T10:00:00Z",
          reasons: [],
        },
      }),
    ValidationError
  );
});

test("validateReferralTransition permits valid lifecycle and rejects invalid jumps", () => {
  assert.doesNotThrow(() => validateReferralTransition("NEW", "REVIEWED"));
  assert.doesNotThrow(() => validateReferralTransition("REVIEWED", "REFERRED"));
  assert.doesNotThrow(() => validateReferralTransition("REFERRED", "TREATED"));
  assert.throws(() => validateReferralTransition("NEW", "TREATED"), ConflictError);
  assert.throws(() => validateReferralTransition("CLOSED", "NEW"), ConflictError);
});

test("validateIndividualDoctorVisitRequestInput and sync batch bounds", () => {
  assert.throws(
    () =>
      validateIndividualDoctorVisitRequestInput({
        patientId: UUID_1,
        villageId: UUID_2,
        reasonForException: "Critical case",
        cannotTravelJustification: "   ",
        urgency: "URGENT",
      }),
    ValidationError
  );

  const tooMany = Array.from({ length: 51 }, (_, idx) => ({
    clientEventUuid: `00000000-0000-4000-8000-${String(idx + 1).padStart(12, "0")}`,
    entityType: "HEALTH_VISIT" as const,
    payload: {},
  }));

  assert.throws(
    () =>
      validateSyncBatchSubmitInput({
        clientBatchUuid: UUID_1,
        deviceUuid: UUID_2,
        clientAppVersion: "0.1.0",
        batchCreatedAtUtc: "2026-12-16T10:00:00Z",
        items: tooMany,
      }),
    ValidationError
  );
});
