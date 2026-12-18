import assert from "node:assert/strict";
import test from "node:test";
import {
  SYNTHETIC_DOCTOR_EVIDENCE_RECORDS,
  SYNTHETIC_SUPERVISOR_RISK_SUMMARIES,
} from "../src/services/mock/screeningEvidenceFixtures";

test("Doctor screening evidence fixtures preserve original & repeat readings and rule versions", () => {
  assert.ok(SYNTHETIC_DOCTOR_EVIDENCE_RECORDS.length >= 2);
  const repeatRecord = SYNTHETIC_DOCTOR_EVIDENCE_RECORDS.find(
    (r) => r.measurements.some((m) => m.isRepeatMeasurement)
  );
  assert.ok(repeatRecord, "Expected at least one record with repeat measurement evidence");
  assert.equal(repeatRecord.isSyntheticDemo, true);
  assert.ok(repeatRecord.measurements.some((m) => !m.isRepeatMeasurement));
  assert.ok(repeatRecord.ruleVersion.length > 0);
  assert.ok(repeatRecord.activityContext.interpretationText.length > 0);
});

test("Supervisor aggregate risk summaries contain no patient identifiers", () => {
  assert.ok(SYNTHETIC_SUPERVISOR_RISK_SUMMARIES.length >= 2);
  for (const summary of SYNTHETIC_SUPERVISOR_RISK_SUMMARIES) {
    assert.equal(summary.isSyntheticDemo, true);
    assert.equal(
      summary.greenCount + summary.amberCount + summary.orangeCount + summary.redCount,
      summary.totalScreenings
    );
    const serialized = JSON.stringify(summary);
    assert.equal(serialized.includes("patient"), false);
    assert.equal(serialized.includes("fullName"), false);
  }
});
