import test from "node:test";
import assert from "node:assert/strict";
import {
  getClinicalCaseById,
  getClinicalCases,
  getDoctorAdvices,
  getDoctorOverview,
  getDoctorReports,
  getOutbreakInsights,
  getSupervisorAssignments,
  getSupervisorBroadcasts,
  getSupervisorOutbreakCenter,
  getSupervisorOverview,
  getSupervisorUsers,
  getSupervisorVillageById,
  getSupervisorVillages,
  getSupervisorWorkerById,
  getSupervisorWorkers,
} from "../src/services/portalService";

test("Doctor clinical services deny SUPERVISOR role access", async () => {
  await assert.rejects(() => getDoctorOverview("SUPERVISOR"), /FORBIDDEN_ROLE/);
  await assert.rejects(() => getClinicalCases("SUPERVISOR"), /FORBIDDEN_ROLE/);
  await assert.rejects(() => getClinicalCaseById("SUPERVISOR", "case-sunita"), /FORBIDDEN_ROLE/);
  await assert.rejects(() => getDoctorAdvices("SUPERVISOR"), /FORBIDDEN_ROLE/);
  await assert.rejects(() => getOutbreakInsights("SUPERVISOR"), /FORBIDDEN_ROLE/);
  await assert.rejects(() => getDoctorReports("SUPERVISOR"), /FORBIDDEN_ROLE/);
});

test("Supervisor operational services deny DOCTOR role access", async () => {
  await assert.rejects(() => getSupervisorOverview("DOCTOR"), /FORBIDDEN_ROLE/);
  await assert.rejects(() => getSupervisorVillages("DOCTOR"), /FORBIDDEN_ROLE/);
  await assert.rejects(() => getSupervisorVillageById("DOCTOR", "v-rampur"), /FORBIDDEN_ROLE/);
  await assert.rejects(() => getSupervisorWorkers("DOCTOR"), /FORBIDDEN_ROLE/);
  await assert.rejects(() => getSupervisorWorkerById("DOCTOR", "asha-1"), /FORBIDDEN_ROLE/);
  await assert.rejects(() => getSupervisorAssignments("DOCTOR"), /FORBIDDEN_ROLE/);
  await assert.rejects(() => getSupervisorOutbreakCenter("DOCTOR"), /FORBIDDEN_ROLE/);
  await assert.rejects(() => getSupervisorUsers("DOCTOR"), /FORBIDDEN_ROLE/);
  await assert.rejects(() => getSupervisorBroadcasts("DOCTOR"), /FORBIDDEN_ROLE/);
});

test("Doctor and Supervisor portals receive properly scoped data", async () => {
  const doctorOverview = await getDoctorOverview("DOCTOR");
  assert.ok(doctorOverview.criticalQueue.length > 0);
  assert.ok(doctorOverview.kpis.totalScreened > 0);

  const supervisorOverview = await getSupervisorOverview("SUPERVISOR");
  assert.ok(supervisorOverview.villages.length > 0);
  assert.equal("criticalQueue" in supervisorOverview, false);
});
