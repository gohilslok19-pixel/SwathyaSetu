import assert from "node:assert/strict";
import test from "node:test";
import { startTestBackend } from "./testApp";

const PHC_A = "00000000-0000-4000-9000-000000000010";
const VIL_A = "00000000-0000-4000-9000-000000000020";
const VIL_B = "00000000-0000-4000-9000-000000000021";
const DOC_ID = "00000000-0000-4000-8000-000000000101";
const ASHA_ID = "00000000-0000-4000-8000-000000000301";
const PAT_ID = "00000000-0000-4000-9000-000000000510";
const HH_ID = "00000000-0000-4000-9000-000000000500";
const DEV_UUID = "22222222-2222-4222-8222-222222222600";
const DEV_ROW_ID = "00000000-0000-4000-9000-000000000600";
const BATCH_UUID = "33333333-3333-4333-8333-333333333610";
const BATCH_ROW_ID = "00000000-0000-4000-9000-000000000610";
const VISIT_ID = "00000000-0000-4000-9000-000000000700";
const RULE_SET_ID = "00000000-0000-4000-9000-000000000400";

test("Supervisor operations and ASHA mobile bootstrap + partial offline sync", async () => {
  const srv = await startTestBackend((sql) => {
    if (sql.includes("FROM village_coverage_snapshots")) {
      return { rowCount: 1, rows: [{ total: "0" }] };
    }
    if (sql.includes("INSERT INTO doctor_village_assignments")) {
      return {
        rowCount: 1,
        rows: [
          {
            id: "00000000-0000-4000-9000-000000000810",
            village_id: VIL_A,
            phc_id: PHC_A,
            doctor_user_id: DOC_ID,
            status: "PENDING",
            priority: "HIGH",
            scheduled_start_at: "2026-12-17T09:00:00Z",
            created_at: "2026-12-16T09:00:00Z",
          },
        ],
      };
    }
    if (sql.includes("INSERT INTO individual_doctor_visit_requests")) {
      return { rowCount: 1, rows: [{ id: "00000000-0000-4000-9000-000000000820" }] };
    }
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
    return { rowCount: 0, rows: [] };
  });

  try {
    // 1. Supervisor login
    const supLoginRes = await fetch(`${srv.baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        identifier: "supervisor@swasthsetu.demo",
        password: "DemoSupervisor#2026",
        surface: "WEB",
      }),
    });
    const supCookie = supLoginRes.headers.get("set-cookie")!.split(";")[0]!;

    // Default village doctor assignment succeeds
    const assignRes = await fetch(`${srv.baseUrl}/api/v1/supervisor/doctor-assignments`, {
      method: "POST",
      headers: { Cookie: supCookie, "Content-Type": "application/json" },
      body: JSON.stringify({
        villageId: VIL_A,
        phcId: PHC_A,
        doctorUserId: DOC_ID,
        scheduledStartAtUtc: "2026-12-17T09:00:00Z",
        assignmentReason: "Routine village screening camp",
        priority: "HIGH",
      }),
    });
    assert.equal(assignRes.status, 201);

    // Exceptional individual visit without justification returns 400
    const badIndivRes = await fetch(`${srv.baseUrl}/api/v1/supervisor/individual-visit-requests`, {
      method: "POST",
      headers: { Cookie: supCookie, "Content-Type": "application/json" },
      body: JSON.stringify({
        patientId: PAT_ID,
        villageId: VIL_A,
        reasonForException: "Critical case",
        cannotTravelJustification: "",
        urgency: "URGENT",
      }),
    });
    assert.equal(badIndivRes.status, 400);

    // Supervisor blocked from ASHA mobile bootstrap
    const supMobileRes = await fetch(`${srv.baseUrl}/api/v1/mobile/bootstrap`, {
      headers: { Cookie: supCookie },
    });
    assert.equal(supMobileRes.status, 403);

    // 2. ASHA Android login
    const ashaLoginRes = await fetch(`${srv.baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        identifier: "asha.kavita@swasthsetu.demo",
        password: "DemoAsha#2026",
        surface: "ANDROID",
      }),
    });
    const ashaJson = (await ashaLoginRes.json()) as { data: { accessToken: string } };
    const bearer = `Bearer ${ashaJson.data.accessToken}`;

    // Mobile bootstrap succeeds
    const bootRes = await fetch(`${srv.baseUrl}/api/v1/mobile/bootstrap`, {
      headers: { Authorization: bearer },
    });
    assert.equal(bootRes.status, 200);

    // Offline sync batch supports partial success (1 valid visit + 1 unauthorized village household)
    const syncRes = await fetch(`${srv.baseUrl}/api/v1/sync/batches`, {
      method: "POST",
      headers: { Authorization: bearer, "Content-Type": "application/json" },
      body: JSON.stringify({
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
              villageId: VIL_B, // Outside ASHA's assigned village
              householdLabel: "HH-UNAUTH",
              headOfHouseholdName: "Unauthorized Head",
            },
          },
        ],
      }),
    });

    assert.equal(syncRes.status, 200);
    const syncJson = (await syncRes.json()) as {
      ok: boolean;
      data: { status: string; acceptedCount: number; rejectedCount: number };
    };
    assert.equal(syncJson.ok, true);
    assert.equal(syncJson.data.status, "PARTIAL_SUCCESS");
    assert.equal(syncJson.data.acceptedCount, 1);
    assert.equal(syncJson.data.rejectedCount, 1);
  } finally {
    await srv.close();
  }
});
