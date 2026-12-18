import assert from "node:assert/strict";
import test from "node:test";
import {
  ManualAgeGroupError,
  RuleEngineError,
  RuleValidationError,
  resolvePatientAgeProfile,
} from "../src";

test("resolvePatientAgeProfile resolves exact DOB across all 9 age groups", () => {
  const ref = "2026-12-17T10:00:00Z";

  const cases: Array<[string, string, number, number]> = [
    ["2026-12-17", "NEWBORN", 0, 0],
    ["2026-12-11", "NEWBORN", 6, 0],
    ["2026-12-10", "YOUNG_INFANT", 7, 0],
    ["2026-10-19", "YOUNG_INFANT", 59, 0],
    ["2026-10-18", "INFANT", 60, 0],
    ["2026-01-10", "INFANT", 341, 0],
    ["2025-12-17", "TODDLER_PRESCHOOL", 365, 1],
    ["2022-12-17", "TODDLER_PRESCHOOL", 1461, 4],
    ["2021-12-17", "CHILD", 1826, 5],
    ["2017-12-17", "CHILD", 3287, 9],
    ["2016-12-17", "ADOLESCENT", 3652, 10],
    ["2009-12-17", "ADOLESCENT", 6209, 17],
    ["2008-12-17", "ADULT_YOUNG", 6574, 18],
    ["1987-12-17", "ADULT_YOUNG", 14245, 39],
    ["1986-12-17", "ADULT_MIDDLE", 14610, 40],
    ["1962-12-17", "ADULT_MIDDLE", 23376, 64],
    ["1961-12-17", "OLDER_ADULT", 23741, 65],
  ];

  for (const [dob, expectedGroup, expectedDays, expectedYears] of cases) {
    const profile = resolvePatientAgeProfile({
      dateOfBirth: dob,
      sex: "FEMALE",
      referenceDateUtc: ref,
    });
    assert.equal(profile.ageGroup, expectedGroup, `DOB ${dob} -> ${expectedGroup}`);
    assert.equal(profile.exactDays, expectedDays, `DOB ${dob} days`);
    assert.equal(profile.completedYears, expectedYears, `DOB ${dob} years`);
    assert.equal(profile.isEstimated, false);
    assert.equal(profile.uncertainty.precision, "EXACT_DOB");
  }
});

test("resolvePatientAgeProfile marks approximate age uncertainty and boundary flags", () => {
  const zeroYears = resolvePatientAgeProfile({
    approxAgeYears: 0,
    sex: "FEMALE",
    referenceDateUtc: "2026-12-17T10:00:00Z",
  });
  assert.equal(zeroYears.isEstimated, true);
  assert.equal(zeroYears.uncertainty.precision, "YEARS");
  assert.equal(zeroYears.uncertainty.crossesClinicalBoundary, true);
  assert.ok(zeroYears.uncertainty.warningText);

  const youngInfantDays = resolvePatientAgeProfile({
    approxAgeDays: 7,
    sex: "MALE",
    referenceDateUtc: "2026-12-17T10:00:00Z",
  });
  assert.equal(youngInfantDays.ageGroup, "YOUNG_INFANT");
  assert.equal(youngInfantDays.uncertainty.precision, "DAYS");
  assert.equal(youngInfantDays.uncertainty.crossesClinicalBoundary, true);
});

test("resolvePatientAgeProfile handles pregnancy/postpartum overlays and rejects manual ageGroup", () => {
  const pregnant = resolvePatientAgeProfile({
    dateOfBirth: "2000-05-01",
    sex: "FEMALE",
    pregnancyStatus: "PREGNANT",
    gestationWeeks: 28,
    referenceDateUtc: "2026-12-17T10:00:00Z",
  });
  assert.equal(pregnant.ageGroup, "ADULT_YOUNG");
  assert.equal(pregnant.pregnancyOverlay.applicable, true);
  assert.equal(pregnant.pregnancyOverlay.overlayCode, "MATERNAL_PREGNANCY");
  assert.equal(pregnant.pregnancyOverlay.gestationWeeks, 28);

  const postpartum = resolvePatientAgeProfile({
    dateOfBirth: "1998-05-01",
    sex: "FEMALE",
    pregnancyStatus: "POSTPARTUM",
    postpartumDays: 10,
    referenceDateUtc: "2026-12-17T10:00:00Z",
  });
  assert.equal(postpartum.pregnancyOverlay.overlayCode, "MATERNAL_POSTPARTUM");

  assert.throws(
    () =>
      resolvePatientAgeProfile({
        dateOfBirth: "2020-01-01",
        sex: "FEMALE",
        pregnancyStatus: "PREGNANT",
      }),
    RuleValidationError
  );

  assert.throws(
    () =>
      resolvePatientAgeProfile({
        dateOfBirth: "2000-01-01",
        sex: "MALE",
        pregnancyStatus: "PREGNANT",
      }),
    RuleValidationError
  );

  assert.throws(
    () =>
      resolvePatientAgeProfile({
        dateOfBirth: "2000-01-01",
        sex: "FEMALE",
        ageGroup: "OLDER_ADULT",
      } as never),
    ManualAgeGroupError
  );

  assert.throws(
    () =>
      resolvePatientAgeProfile({
        dateOfBirth: "2027-01-01",
        sex: "FEMALE",
        referenceDateUtc: "2026-12-17T10:00:00Z",
      }),
    RuleEngineError
  );
});
