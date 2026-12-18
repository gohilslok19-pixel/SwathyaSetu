import assert from "node:assert/strict";
import test from "node:test";
import { getPortalService } from "../src/services";

test("Global search isolates scopes: Supervisor search never leaks patient records", async () => {
  const portal = getPortalService();
  const queue = await portal.listTriageQueue();
  const samplePatient = queue[0];
  assert.ok(samplePatient);

  // Search for patient full name as DOCTOR -> should return PATIENT or REFERRAL hit
  const doctorResults = await portal.globalSearch("DOCTOR", samplePatient.fullName.split(" ")[0]!);
  assert.ok(
    doctorResults.some((item) => item.kind === "PATIENT" || item.kind === "REFERRAL"),
    "Doctor search must match authorized patient records"
  );

  // Search same patient name as SUPERVISOR -> must NEVER return PATIENT or REFERRAL hits
  const supervisorResults = await portal.globalSearch(
    "SUPERVISOR",
    samplePatient.fullName.split(" ")[0]!
  );
  assert.equal(
    supervisorResults.some((item) => item.kind === "PATIENT" || item.kind === "REFERRAL"),
    false,
    "Supervisor search must never return patient clinical entities"
  );
});

test("Referral transitions enforce state machine rules and reject invalid backward jump", async () => {
  const portal = getPortalService();
  const referrals = await portal.listReferrals();
  const newRef = referrals.find((r) => r.status === "NEW");
  if (newRef) {
    const reviewed = await portal.transitionReferralStatus({
      referralId: newRef.id,
      nextStatus: "REVIEWED",
      notes: "Reviewed vital readings and activity context.",
      actorName: "Dr. Rajesh Kulkarni",
    });
    assert.equal(reviewed.status, "REVIEWED");

    await assert.rejects(
      portal.transitionReferralStatus({
        referralId: reviewed.id,
        nextStatus: "NEW",
        actorName: "Dr. Rajesh Kulkarni",
      }),
      /Invalid referral status transition/i
    );
  }
});

test("Date-range and category filters isolate maternal & child cases cleanly", async () => {
  const portal = getPortalService();
  const maternal = await portal.listTriageQueue({ category: "PREGNANT" });
  assert.ok(maternal.every((p) => p.categories.includes("PREGNANT")));

  const impossibleFutureRange = await portal.listTriageQueue({ dateFrom: "2099-01-01" });
  assert.equal(impossibleFutureRange.length, 0);
});
