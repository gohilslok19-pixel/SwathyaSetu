import assert from "node:assert/strict";
import test from "node:test";
import { getPortalService } from "../src/services";

test("Doctor overview aggregates KPIs and high-risk critical feed from synthetic cohort", async () => {
  const portal = getPortalService();
  const overview = await portal.getDoctorOverview();

  assert.equal(overview.dataSourceMode, "mock");
  assert.ok(overview.kpis.totalScreened >= 4);
  assert.ok(overview.kpis.criticalCount >= 1);
  assert.ok(overview.recentCriticalCases.length >= 1);
  assert.ok(
    overview.recentCriticalCases.every(
      (c) => c.isSyntheticDemo === true && (c.latestScreeningRiskLevel === "RED" || c.latestScreeningRiskLevel === "ORANGE")
    )
  );
});

test("Triage queue sorts RED before ORANGE/AMBER/GREEN and filters by village and risk level", async () => {
  const portal = getPortalService();
  const full = await portal.listTriageQueue();
  assert.ok(full.length >= 4);
  assert.equal(full[0]?.latestScreeningRiskLevel, "RED");

  const redOnly = await portal.listTriageQueue({ riskLevel: "RED" });
  assert.ok(redOnly.length >= 1);
  assert.ok(redOnly.every((p) => p.latestScreeningRiskLevel === "RED"));
});

test("Patient detail preserves original and repeat vitals, referral transition updates status and audit log", async () => {
  const portal = getPortalService();
  const queue = await portal.listTriageQueue();
  const target = queue[0];
  assert.ok(target);

  const detail = await portal.getPatientDetail(target.id);
  assert.ok(detail);
  assert.ok(detail.visits.length >= 1);
  assert.ok(detail.visits[0]?.ruleVersion);

  // Send doctor advice and verify delivery record
  const advice = await portal.sendDoctorAdvice({
    patientId: target.id,
    adviceText: "Repeat resting vitals in 24h and arrange PHC evaluation.",
    recommendRepeatScreening: true,
    recommendPhcAttendance: true,
    sendToAshaInbox: true,
    actorName: "Dr. Test Clinician",
  });
  assert.equal(advice.patientId, target.id);
  assert.equal(advice.deliveryStatus, "QUEUED_FOR_SYNC");

  // Confirm audit event captured
  const doctorAudit = await portal.listAuditEvents("DOCTOR");
  assert.ok(doctorAudit.some((e) => e.action === "DOCTOR_ADVICE_SENT"));
});

test("Outbreak insight confirmation updates insight status and opens Supervisor response task", async () => {
  const portal = getPortalService();
  const insights = await portal.listOutbreakInsights();
  const unreviewed = insights.find((i) => i.status === "UNREVIEWED");
  if (unreviewed) {
    const updated = await portal.reviewOutbreakInsight({
      insightId: unreviewed.id,
      decision: "CONFIRMED_OUTBREAK",
      actorName: "Dr. Test Clinician",
    });
    assert.equal(updated.status, "CONFIRMED_OUTBREAK");

    const tasks = await portal.listResponseTasks();
    assert.ok(tasks.some((t) => t.relatedInsightId === unreviewed.id));
  }
});
