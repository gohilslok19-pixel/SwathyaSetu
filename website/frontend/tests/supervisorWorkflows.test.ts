import assert from "node:assert/strict";
import test from "node:test";
import { getPortalService } from "../src/services";

test("Supervisor overview returns aggregate village data and operational KPIs without patient clinical profiles", async () => {
  const portal = getPortalService();
  const overview = await portal.getSupervisorOverview();

  assert.equal(overview.dataSourceMode, "mock");
  assert.ok(overview.kpis.villagesCount >= 2);
  assert.ok(overview.villages.length >= 2);
  assert.ok(overview.escalationThresholdHours >= 1);
  assert.equal(Object.hasOwn(overview, "patients"), false);
});

test("Supervisor can schedule village camp and exceptional individual doctor assignments", async () => {
  const portal = getPortalService();
  const villages = await portal.listVillages();
  const village = villages[0];
  assert.ok(village);

  const camp = await portal.createDoctorAssignment({
    assignmentKind: "VILLAGE_CAMP",
    villageId: village.id,
    doctorName: "Dr. Rajesh Kulkarni",
    scheduledDate: "2026-12-22",
    reason: "Bi-weekly screening follow-up camp",
    priority: "MEDIUM",
    actorName: "Sunita Deshmukh",
  });
  assert.equal(camp.assignmentKind, "VILLAGE_CAMP");

  const exception = await portal.createDoctorAssignment({
    assignmentKind: "INDIVIDUAL_EXCEPTION",
    villageId: village.id,
    doctorName: "Dr. Rajesh Kulkarni",
    scheduledDate: "2026-12-23",
    reason: "Bedbound elderly check",
    priority: "HIGH",
    patientLabel: "HH-014 Elderly Member",
    cannotTravelJustification: "Severe mobility impairment documented by ASHA",
    actorName: "Sunita Deshmukh",
  });
  assert.equal(exception.assignmentKind, "INDIVIDUAL_EXCEPTION");
  assert.equal(exception.patientLabel, "HH-014 Elderly Member");
});

test("Supervisor can manage ASHA workers, response tasks, escalation threshold, and broadcast advisories", async () => {
  const portal = getPortalService();
  const villages = await portal.listVillages();
  const village = villages[0];
  assert.ok(village);

  const worker = await portal.createAshaWorker({
    fullName: "Meera Kale",
    workerCode: "ASHA-TEST-99",
    villageId: village.id,
    actorName: "Sunita Deshmukh",
  });
  assert.equal(worker.accountStatus, "ACTIVE");

  const deactivated = await portal.toggleAshaWorkerStatus(worker.id, "Sunita Deshmukh");
  assert.equal(deactivated.accountStatus, "INACTIVE");

  const task = await portal.createResponseTask({
    villageId: village.id,
    taskType: "WATER_TESTING_REQUEST",
    title: "Test borewell source",
    description: "Check water supply quality near hamlet B",
    ownerName: "Sanitation Coordinator",
    priority: "HIGH",
    deadlineDate: "2026-12-24",
    actorName: "Sunita Deshmukh",
  });
  assert.equal(task.status, "ASSIGNED");

  const completed = await portal.transitionResponseTask({
    taskId: task.id,
    nextStatus: "COMPLETED",
    completionNotes: "Samples dispatched cleanly.",
    actorName: "Sunita Deshmukh",
  });
  assert.equal(completed.status, "COMPLETED");

  const newHours = await portal.updateEscalationThresholdHours(36, "Sunita Deshmukh");
  assert.equal(newHours, 36);

  const advisory = await portal.publishAdvisory({
    title: "Heatwave Rest Protocol",
    messageBody: "Ensure shaded 15-minute recovery before repeat BP checks.",
    targetVillageName: village.name,
    priority: "HIGH",
    expiresAtUtc: "2026-12-30T23:59:00Z",
    actorName: "Sunita Deshmukh",
  });
  assert.equal(advisory.targetVillageName, village.name);

  const audits = await portal.listAuditEvents("SUPERVISOR");
  assert.ok(audits.some((e) => e.action === "ADVISORY_PUBLISHED"));
});
