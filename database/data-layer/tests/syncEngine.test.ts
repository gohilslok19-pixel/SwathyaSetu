import assert from "node:assert/strict";
import test from "node:test";
import type { ActorContext } from "../src/contracts/common";
import { AuthorizationError } from "../src/errors/databaseErrors";
import { PostgresAuditRepository } from "../src/repositories/auditRepository";
import { PostgresPatientRepository } from "../src/repositories/patientRepository";
import { PostgresSyncRepository } from "../src/repositories/syncRepository";
import { PostgresVisitRepository } from "../src/repositories/visitRepository";
import { OfflineSyncService } from "../src/services/offlineSyncService";
import { MockDbTransactionManager } from "./mockDb";

const ASHA_ID = "00000000-0000-4000-8000-000000000301";
const DEV_UUID = "22222222-2222-4222-8222-222222222600";
const DEV_ROW_ID = "00000000-0000-4000-9000-000000000600";
const BATCH_UUID = "33333333-3333-4333-8333-333333333610";
const BATCH_ROW_ID = "00000000-0000-4000-9000-000000000610";
const VIL_A = "00000000-0000-4000-9000-000000000020";
const VIL_B = "00000000-0000-4000-9000-000000000021";
const HH_ID = "00000000-0000-4000-9000-000000000500";
const PAT_ID = "00000000-0000-4000-9000-000000000510";
const VISIT_ID = "00000000-0000-4000-9000-000000000700";
const RULE_SET_ID = "00000000-0000-4000-9000-000000000400";

const ashaActor: ActorContext = {
  userId: ASHA_ID,
  roles: ["ASHA_WORKER"],
  assignedPhcIds: ["00000000-0000-4000-9000-000000000010"],
  assignedVillageIds: [VIL_A],
  correlationId: "corr-sync-1",
};

test("OfflineSyncService rejects unregistered devices", async () => {
  const db = new MockDbTransactionManager(() => ({ rowCount: 0, rows: [] }));
  const syncService = new OfflineSyncService(
    db,
    new PostgresSyncRepository(),
    new PostgresPatientRepository(),
    new PostgresVisitRepository(),
    new PostgresAuditRepository()
  );

  await assert.rejects(
    () =>
      syncService.processBatch(ashaActor, {
        clientBatchUuid: BATCH_UUID,
        deviceUuid: DEV_UUID,
        clientAppVersion: "0.1.0",
        batchCreatedAtUtc: "2026-12-16T08:00:00Z",
        items: [
          {
            clientEventUuid: "44444444-4444-4444-8444-444444444701",
            entityType: "HOUSEHOLD",
            payload: {
              villageId: VIL_A,
              householdLabel: "HH-1",
              headOfHouseholdName: "Head A",
            },
          },
        ],
      }),
    AuthorizationError
  );
});

test("OfflineSyncService supports partial success via SAVEPOINTs and isolates unauthorized village items", async () => {
  const db = new MockDbTransactionManager((sql) => {
    if (sql.includes("FROM sync_device_registry")) {
      return { rowCount: 1, rows: [{ id: DEV_ROW_ID }] };
    }
    if (sql.includes("FROM sync_batches") && sql.includes("WHERE client_batch_uuid")) {
      return { rowCount: 0, rows: [] };
    }
    if (sql.includes("INSERT INTO sync_batches")) {
      return { rowCount: 1, rows: [{ id: BATCH_ROW_ID }] };
    }
    if (sql.includes("FROM health_visits") && sql.includes("WHERE client_event_uuid")) {
      return { rowCount: 0, rows: [] };
    }
    if (sql.includes("INSERT INTO health_visits")) {
      return {
        rowCount: 1,
        rows: [
          {
            id: VISIT_ID,
            client_event_uuid: "44444444-4444-4444-8444-444444444701",
            patient_id: PAT_ID,
            village_id: VIL_A,
            asha_worker_id: ASHA_ID,
            primary_category_code: "GENERAL",
            recorded_at: "2026-12-16T08:00:00Z",
            server_received_at: "2026-12-16T08:05:00Z",
            origin_mode: "OFFLINE",
            record_status: "ACTIVE",
            supersedes_visit_id: null,
          },
        ],
      };
    }
    if (sql.includes("INSERT INTO risk_evaluations")) {
      return { rowCount: 1, rows: [{ id: "00000000-0000-4000-9000-000000000710" }] };
    }
    return { rowCount: 1, rows: [] };
  });

  const syncService = new OfflineSyncService(
    db,
    new PostgresSyncRepository(),
    new PostgresPatientRepository(),
    new PostgresVisitRepository(),
    new PostgresAuditRepository()
  );

  const result = await syncService.processBatch(ashaActor, {
    clientBatchUuid: BATCH_UUID,
    deviceUuid: DEV_UUID,
    clientAppVersion: "0.1.0",
    batchCreatedAtUtc: "2026-12-16T08:00:00Z",
    items: [
      {
        clientEventUuid: "44444444-4444-4444-8444-444444444701",
        entityType: "HEALTH_VISIT",
        payload: {
          patientId: PAT_ID,
          householdId: HH_ID,
          villageId: VIL_A,
          primaryCategoryCode: "GENERAL",
          recordedAtUtc: "2026-12-16T08:00:00Z",
          originMode: "OFFLINE",
          vitals: [],
          symptoms: [],
          evaluation: {
            ruleSetId: RULE_SET_ID,
            ruleVersion: "placeholder-dev-v0",
            riskCategory: "NORMAL",
            evaluationSource: "LOCAL_DEVICE",
            evaluatedAtUtc: "2026-12-16T08:00:00Z",
            reasons: [],
          },
        },
      },
      {
        clientEventUuid: "44444444-4444-4444-8444-444444444702",
        entityType: "HOUSEHOLD",
        payload: {
          villageId: VIL_B, // Unauthorized village
          householdLabel: "HH-UNAUTH",
          headOfHouseholdName: "Unauthorized Head",
        },
      },
    ],
  });

  assert.equal(result.status, "PARTIAL_SUCCESS");
  assert.equal(result.acceptedCount, 1);
  assert.equal(result.rejectedCount, 1);
  assert.equal(result.acks[0]?.status, "ACCEPTED");
  assert.equal(result.acks[1]?.status, "REJECTED");
  assert.equal(result.acks[1]?.errorCode, "AUTHORIZATION_ERROR");
  assert.ok(db.queries.some((q) => q.sql.includes("SAVEPOINT sp_sync_item_0")));
  assert.ok(db.queries.some((q) => q.sql.includes("ROLLBACK TO SAVEPOINT sp_sync_item_1")));
  assert.ok(db.queries.some((q) => q.sql.includes("INSERT INTO sync_error_events")));
  assert.ok(db.queries.some((q) => q.sql.includes("INSERT INTO audit_events")));
});
