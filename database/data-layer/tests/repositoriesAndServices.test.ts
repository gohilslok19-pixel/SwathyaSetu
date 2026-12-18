import assert from "node:assert/strict";
import test from "node:test";
import type { ActorContext } from "../src/contracts/common";
import { AuthorizationError, ConflictError } from "../src/errors/databaseErrors";
import { PostgresAuditRepository } from "../src/repositories/auditRepository";
import { PostgresReferralRepository } from "../src/repositories/referralRepository";
import { PostgresSupervisorRepository } from "../src/repositories/supervisorRepository";
import { PostgresVisitRepository } from "../src/repositories/visitRepository";
import { ClinicalWorkflowService } from "../src/services/clinicalWorkflowService";
import { SupervisorOpsService } from "../src/services/supervisorOpsService";
import { MockDbTransactionManager } from "./mockDb";

const PHC_A = "00000000-0000-4000-9000-000000000010";
const PHC_B = "00000000-0000-4000-9000-000000000011";
const VIL_A = "00000000-0000-4000-9000-000000000020";
const VIL_B = "00000000-0000-4000-9000-000000000021";
const DOC_ID = "00000000-0000-4000-8000-000000000101";
const SUP_ID = "00000000-0000-4000-8000-000000000201";
const ASHA_ID = "00000000-0000-4000-8000-000000000301";
const REF_ID = "00000000-0000-4000-9000-000000000800";
const PAT_ID = "00000000-0000-4000-9000-000000000510";
const HH_ID = "00000000-0000-4000-9000-000000000500";
const VISIT_ID = "00000000-0000-4000-9000-000000000700";

const doctorActor: ActorContext = {
  userId: DOC_ID,
  roles: ["DOCTOR"],
  assignedPhcIds: [PHC_A],
  assignedVillageIds: [VIL_A],
  correlationId: "corr-doc-1",
};

const supervisorActor: ActorContext = {
  userId: SUP_ID,
  roles: ["SUPERVISOR"],
  assignedPhcIds: [PHC_A],
  assignedVillageIds: [VIL_A],
  correlationId: "corr-sup-1",
};

test("ClinicalWorkflowService enforces role & PHC scope and writes history + audit", async () => {
  const db = new MockDbTransactionManager((sql) => {
    if (sql.includes("FROM referrals") && sql.includes("FOR UPDATE")) {
      return {
        rowCount: 1,
        rows: [
          {
            id: REF_ID,
            patient_id: PAT_ID,
            visit_id: VISIT_ID,
            village_id: VIL_A,
            assigned_phc_id: PHC_A,
            assigned_doctor_id: DOC_ID,
            severity: "CRITICAL",
            referral_reasons: ["PLACEHOLDER"],
            destination_facility: null,
            status: "NEW",
            version: 1,
            reviewed_at: null,
            referred_at: null,
            treated_at: null,
            created_at: "2026-12-16T00:00:00Z",
            updated_at: "2026-12-16T00:00:00Z",
          },
        ],
      };
    }

    if (sql.includes("UPDATE referrals")) {
      return {
        rowCount: 1,
        rows: [
          {
            id: REF_ID,
            patient_id: PAT_ID,
            visit_id: VISIT_ID,
            village_id: VIL_A,
            assigned_phc_id: PHC_A,
            assigned_doctor_id: DOC_ID,
            severity: "CRITICAL",
            referral_reasons: ["PLACEHOLDER"],
            destination_facility: "District Hospital",
            status: "REVIEWED",
            version: 2,
            reviewed_at: "2026-12-16T00:05:00Z",
            referred_at: null,
            treated_at: null,
            created_at: "2026-12-16T00:00:00Z",
            updated_at: "2026-12-16T00:05:00Z",
          },
        ],
      };
    }

    return { rowCount: 1, rows: [{ total: "0" }] };
  });

  const service = new ClinicalWorkflowService(
    db,
    new PostgresReferralRepository(),
    new PostgresAuditRepository()
  );

  // Supervisor cannot access Doctor triage queue
  await assert.rejects(
    () => service.getDoctorTriageQueue(supervisorActor, { phcId: PHC_A, page: 1, pageSize: 20 }),
    AuthorizationError
  );

  // Doctor cannot access unassigned PHC_B
  await assert.rejects(
    () => service.getDoctorTriageQueue(doctorActor, { phcId: PHC_B, page: 1, pageSize: 20 }),
    AuthorizationError
  );

  // Stale expectedVersion triggers ConflictError and rolls back
  await assert.rejects(
    () =>
      service.transitionReferral(doctorActor, {
        referralId: REF_ID,
        expectedVersion: 99,
        nextStatus: "REVIEWED",
      }),
    ConflictError
  );
  assert.equal(db.rolledBackCount, 1);

  // Valid transition commits referral update + referral_status_history + audit_events
  const updated = await service.transitionReferral(doctorActor, {
    referralId: REF_ID,
    expectedVersion: 1,
    nextStatus: "REVIEWED",
    destinationFacility: "District Hospital",
    reason: "Reviewed triage record",
  });

  assert.equal(updated.status, "REVIEWED");
  assert.equal(updated.version, 2);
  assert.equal(db.committedCount, 1);
  assert.ok(db.queries.some((q) => q.sql.includes("INSERT INTO referral_status_history")));
  assert.ok(db.queries.some((q) => q.sql.includes("INSERT INTO audit_events")));
});

test("PostgresVisitRepository deduplicates repeated clientEventUuid submissions", async () => {
  const db = new MockDbTransactionManager((sql) => {
    if (sql.includes("FROM health_visits") && sql.includes("WHERE client_event_uuid")) {
      return {
        rowCount: 1,
        rows: [
          {
            id: VISIT_ID,
            client_event_uuid: "44444444-4444-4444-8444-444444444700",
            patient_id: PAT_ID,
            village_id: VIL_A,
            asha_worker_id: ASHA_ID,
            primary_category_code: "PREGNANT",
            recorded_at: "2026-12-16T09:00:00Z",
            server_received_at: "2026-12-16T10:00:00Z",
            origin_mode: "OFFLINE",
            record_status: "ACTIVE",
          },
        ],
      };
    }
    return { rowCount: 0, rows: [] };
  });

  const visitRepo = new PostgresVisitRepository();
  const ashaActor: ActorContext = {
    userId: ASHA_ID,
    roles: ["ASHA_WORKER"],
    assignedPhcIds: [PHC_A],
    assignedVillageIds: [VIL_A],
    correlationId: "corr-asha-1",
  };

  const result = await db.withAuthorizedTransaction(ashaActor, (tx) =>
    visitRepo.recordVisitWithEvaluation(tx, ashaActor, {
      clientEventUuid: "44444444-4444-4444-8444-444444444700",
      patientId: PAT_ID,
      householdId: HH_ID,
      villageId: VIL_A,
      primaryCategoryCode: "PREGNANT",
      recordedAtUtc: "2026-12-16T09:00:00Z",
      originMode: "OFFLINE",
      vitals: [],
      symptoms: [],
      evaluation: {
        ruleSetId: "00000000-0000-4000-9000-000000000400",
        ruleVersion: "placeholder-dev-v0",
        riskCategory: "NORMAL",
        evaluationSource: "LOCAL_DEVICE",
        evaluatedAtUtc: "2026-12-16T09:00:00Z",
        reasons: [],
      },
    })
  );

  assert.equal(result.created, false);
  assert.equal(result.visit.id, VISIT_ID);
  assert.equal(
    db.queries.some((q) => q.sql.includes("INSERT INTO health_visits")),
    false
  );
});

test("SupervisorOpsService enforces village scope and logs exceptional visits", async () => {
  const db = new MockDbTransactionManager((sql) => {
    if (sql.includes("INSERT INTO individual_doctor_visit_requests")) {
      return { rowCount: 1, rows: [{ id: "00000000-0000-4000-9000-000000000999" }] };
    }
    return { rowCount: 1, rows: [] };
  });

  const service = new SupervisorOpsService(
    db,
    new PostgresSupervisorRepository(),
    new PostgresAuditRepository()
  );

  await assert.rejects(
    () =>
      service.assignDoctorToVillage(supervisorActor, {
        villageId: VIL_B,
        phcId: PHC_A,
        doctorUserId: DOC_ID,
        scheduledStartAtUtc: "2026-12-17T09:00:00Z",
        assignmentReason: "Outreach camp",
        priority: "HIGH",
      }),
    AuthorizationError
  );

  const created = await service.requestIndividualDoctorVisit(supervisorActor, {
    patientId: PAT_ID,
    villageId: VIL_A,
    reasonForException: "Critical postpartum immobilization",
    cannotTravelJustification: "Patient cannot safely travel to PHC",
    urgency: "URGENT",
  });

  assert.equal(created.id, "00000000-0000-4000-9000-000000000999");
  assert.ok(db.queries.some((q) => q.sql.includes("INSERT INTO audit_events")));

  // Cross-PHC village assignment must be rejected even if villageId matches
  await assert.rejects(
    () =>
      service.assignDoctorToVillage(supervisorActor, {
        villageId: VIL_A,
        phcId: PHC_B,
        doctorUserId: DOC_ID,
        scheduledStartAtUtc: "2026-12-17T09:00:00Z",
        assignmentReason: "Outreach camp",
        priority: "HIGH",
      }),
    AuthorizationError
  );
});

test("ClinicalWorkflowService blocks cross-PHC referral mutation before UPDATE and checks advice scope", async () => {
  const db = new MockDbTransactionManager((sql) => {
    if (sql.includes("FROM referrals") && sql.includes("FOR UPDATE")) {
      return {
        rowCount: 1,
        rows: [
          {
            id: REF_ID,
            patient_id: PAT_ID,
            visit_id: VISIT_ID,
            village_id: VIL_B,
            assigned_phc_id: PHC_B,
            assigned_doctor_id: DOC_ID,
            severity: "CRITICAL",
            referral_reasons: ["PLACEHOLDER"],
            destination_facility: null,
            status: "NEW",
            version: 1,
            reviewed_at: null,
            referred_at: null,
            treated_at: null,
            created_at: "2026-12-16T00:00:00Z",
            updated_at: "2026-12-16T00:00:00Z",
          },
        ],
      };
    }

    if (sql.includes("FROM household_members hm") && sql.includes("JOIN villages v")) {
      return {
        rowCount: 1,
        rows: [{ phc_id: PHC_B }],
      };
    }

    return { rowCount: 0, rows: [] };
  });

  const service = new ClinicalWorkflowService(
    db,
    new PostgresReferralRepository(),
    new PostgresAuditRepository()
  );

  await assert.rejects(
    () =>
      service.transitionReferral(doctorActor, {
        referralId: REF_ID,
        expectedVersion: 1,
        nextStatus: "REVIEWED",
      }),
    AuthorizationError
  );

  assert.equal(
    db.queries.some((q) => q.sql.includes("UPDATE referrals")),
    false
  );

  await assert.rejects(
    () =>
      service.sendDoctorAdvice(doctorActor, {
        patientId: PAT_ID,
        targetAshaUserId: ASHA_ID,
        adviceText: "Repeat screening",
        recommendRepeatScreening: true,
        recommendPhcAttendance: false,
        sendToAshaInbox: true,
      }),
    AuthorizationError
  );
});
