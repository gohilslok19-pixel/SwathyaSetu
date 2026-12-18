import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  RuleGovernanceError,
  activateRuleSet,
  approveRuleSet,
  assertRuleSetUsableForScreening,
  checkDeviceRuleFreshness,
  computeRuleSetChecksum,
  type ClinicalRuleSetVersion,
} from "../src";

function loadDraftReferenceRuleSet(): ClinicalRuleSetVersion {
  const filePath = path.resolve(
    __dirname,
    "..",
    "..",
    "rules",
    "reference-screening-rules.v1.json"
  );
  const raw = JSON.parse(fs.readFileSync(filePath, "utf8")) as ClinicalRuleSetVersion;
  return {
    ...raw,
    checksumSha256: computeRuleSetChecksum(raw),
  };
}

test("reference rule set is blocked in PRODUCTION_CLINICAL mode until approved & activated", () => {
  const draft = loadDraftReferenceRuleSet();

  assert.doesNotThrow(() =>
    assertRuleSetUsableForScreening(draft, { mode: "SANDBOX_PREVIEW" })
  );

  assert.throws(
    () =>
      assertRuleSetUsableForScreening(draft, {
        mode: "PRODUCTION_CLINICAL",
        evaluatedAtUtc: "2026-12-17T10:00:00Z",
      }),
    RuleGovernanceError
  );
});

test("only authorized clinical reviewers can approve and activate rule sets", () => {
  const draft = loadDraftReferenceRuleSet();

  assert.throws(
    () =>
      approveRuleSet(
        draft,
        {
          userId: "00000000-0000-4000-8000-000000000010",
          fullName: "Supervisor One",
          role: "SUPERVISOR",
          isAuthorizedClinicalReviewer: false,
        },
        "2026-12-17T09:00:00Z"
      ),
    RuleGovernanceError
  );

  assert.throws(
    () =>
      approveRuleSet(
        draft,
        {
          userId: "00000000-0000-4000-8000-000000000011",
          fullName: "Unverified Doctor",
          role: "DOCTOR",
          isAuthorizedClinicalReviewer: false,
        },
        "2026-12-17T09:00:00Z"
      ),
    RuleGovernanceError
  );

  const reviewer = {
    userId: "00000000-0000-4000-8000-000000000012",
    fullName: "Dr. Meera Deshmukh",
    role: "DOCTOR" as const,
    isAuthorizedClinicalReviewer: true,
    medicalRegistrationRef: "MMC-DEMO-001",
  };

  const approved = approveRuleSet(draft, reviewer, "2026-12-17T09:00:00Z");
  assert.equal(approved.status, "APPROVED");

  const active = activateRuleSet(
    approved,
    reviewer,
    "2026-12-17T09:30:00Z",
    "2027-12-17T09:30:00Z"
  );
  assert.equal(active.status, "ACTIVE");

  assert.doesNotThrow(() =>
    assertRuleSetUsableForScreening(active, {
      mode: "PRODUCTION_CLINICAL",
      evaluatedAtUtc: "2026-12-17T10:00:00Z",
    })
  );

  assert.throws(
    () =>
      assertRuleSetUsableForScreening(active, {
        mode: "PRODUCTION_CLINICAL",
        evaluatedAtUtc: "2028-01-01T00:00:00Z",
      }),
    RuleGovernanceError
  );
});

test("tampered rule checksum and stale offline rules are detected explicitly", () => {
  const draft = loadDraftReferenceRuleSet();
  const tampered: ClinicalRuleSetVersion = {
    ...draft,
    rules: draft.rules.map((r, idx) => (idx === 0 ? { ...r, threshold: 41 } : r)),
  };

  assert.throws(
    () => assertRuleSetUsableForScreening(tampered, { mode: "SANDBOX_PREVIEW" }),
    RuleGovernanceError
  );

  const stale = checkDeviceRuleFreshness({
    deviceRuleVersion: "v1.0.0",
    deviceChecksum: "abc",
    serverLatestVersion: "v1.1.0",
    serverLatestChecksum: "def",
  });
  assert.equal(stale.isStale, true);
  assert.ok(stale.warningMessage?.includes("v1.0.0"));

  const offlineUnknown = checkDeviceRuleFreshness({
    deviceRuleVersion: "v1.0.0",
    deviceChecksum: "abc",
    serverLatestVersion: null,
    serverLatestChecksum: null,
  });
  assert.equal(offlineUnknown.isStale, true);
});
