import assert from "node:assert/strict";
import test from "node:test";
import { PostgresVisitRepository, type ActorContext, type DbTransaction } from "@swasthsetu/data-layer";
import { startTestBackend } from "./testApp";

test("RED screening visit inserts priority_alert_outbox record bypassing AI pipeline", async () => {
  const executedSql: Array<{ text: string; params: readonly unknown[] }> = [];
  const fakeTx: DbTransaction = {
    async query<T extends Record<string, unknown>>(text: string, params: readonly unknown[] = []) {
      executedSql.push({ text, params });
      if (text.includes("FROM health_visits")) {
        return { rowCount: 0, rows: [] as T[] };
      }
      if (text.includes("INSERT INTO health_visits")) {
        return {
          rowCount: 1,
          rows: [
            {
              id: "00000000-0000-4000-8000-000000007701",
              client_event_uuid: "00000000-0000-4000-8000-000000007702",
              patient_id: "00000000-0000-4000-8000-000000007703",
              village_id: "00000000-0000-4000-8000-000000007704",
              asha_worker_id: "00000000-0000-4000-8000-000000000101",
              primary_category_code: "PREGNANT",
              recorded_at: "2026-12-17T08:00:00Z",
              server_received_at: "2026-12-17T08:05:00Z",
              origin_mode: "OFFLINE",
              record_status: "ACTIVE",
              supersedes_visit_id: null,
            } as unknown as T,
          ],
        };
      }
      if (text.includes("INSERT INTO risk_evaluations")) {
        return {
          rowCount: 1,
          rows: [{ id: "00000000-0000-4000-8000-000000007705" } as unknown as T],
        };
      }
      return { rowCount: 1, rows: [] as T[] };
    },
  };

  const actor: ActorContext = {
    userId: "00000000-0000-4000-8000-000000000101",
    roles: ["ASHA_WORKER"],
    assignedPhcIds: ["00000000-0000-4000-8000-000000000201"],
    assignedVillageIds: ["00000000-0000-4000-8000-000000007704"],
    correlationId: "corr-outbox-test",
  };

  const repo = new PostgresVisitRepository();
  const res = await repo.recordVisitWithEvaluation(fakeTx, actor, {
    clientEventUuid: "00000000-0000-4000-8000-000000007702",
    patientId: "00000000-0000-4000-8000-000000007703",
    householdId: "00000000-0000-4000-8000-000000007709",
    villageId: "00000000-0000-4000-8000-000000007704",
    primaryCategoryCode: "PREGNANT",
    recordedAtUtc: "2026-12-17T08:00:00Z",
    originMode: "OFFLINE",
    vitals: [
      {
        measurementType: "BP_SYSTOLIC",
        numericValue: 182,
        unit: "mmHg",
        measuredAtUtc: "2026-12-17T08:00:00Z",
        source: "DEVICE_MANUAL",
      },
    ],
    symptoms: [{ symptomCode: "SEVERE_HEADACHE", symptomLabel: "Severe headache", severity: "SEVERE" }],
    evaluation: {
      ruleSetId: "00000000-0000-4000-8000-000000007710",
      ruleVersion: "1.0.0-draft",
      riskCategory: "CRITICAL",
      screeningRiskLevel: "RED",
      evaluationSource: "LOCAL_DEVICE",
      evaluatedAtUtc: "2026-12-17T08:00:05Z",
      reasons: [{ reasonCode: "BP_RED_MATERNAL", reasonText: "Severe maternal hypertension" }],
    },
  });

  assert.equal(res.created, true);
  const outboxInsert = executedSql.find((q) => q.text.includes("INSERT INTO priority_alert_outbox"));
  assert.ok(outboxInsert, "RED screening visit must write to priority_alert_outbox atomically");
  assert.equal(outboxInsert.params[4], "RED");
});

test("Priority alert reconnection endpoint returns Doctor patient linkage and strips patientId for Supervisors", async () => {
  const alertRow = {
    id: "00000000-0000-4000-8000-000000008801",
    visit_id: "00000000-0000-4000-8000-000000008802",
    patient_id: "00000000-0000-4000-8000-000000008803",
    village_id: "00000000-0000-4000-8000-000000000301",
    risk_evaluation_id: "00000000-0000-4000-8000-000000008804",
    screening_risk_level: "RED",
    alert_reasons: ["Urgent SpO2 < 90%"],
    rule_version: "1.0.0-draft",
    delivery_status: "PENDING",
    bypassed_ai_pipeline: true,
    created_at: "2026-12-17T09:00:00Z",
    acknowledged_at: null,
  };

  const srv = await startTestBackend((text) => {
    if (text.includes("FROM priority_alert_outbox")) {
      return { rowCount: 1, rows: [alertRow] };
    }
    return { rowCount: 0, rows: [] };
  });

  try {
    const docLogin = await fetch(`${srv.baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        identifier: "doctor@swasthsetu.demo",
        password: "DemoDoctor#2026",
        surface: "WEB",
      }),
    });
    const docCookie = docLogin.headers.get("set-cookie")!.split(";")[0]!;

    const supLogin = await fetch(`${srv.baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        identifier: "supervisor@swasthsetu.demo",
        password: "DemoSupervisor#2026",
        surface: "WEB",
      }),
    });
    const supCookie = supLogin.headers.get("set-cookie")!.split(";")[0]!;

    const docRes = await fetch(`${srv.baseUrl}/api/v1/alerts/priority`, {
      headers: { Cookie: docCookie },
    });
    assert.equal(docRes.status, 200);
    const docBody = (await docRes.json()) as {
      data: { items: Array<{ patientId?: string; bypassedAiPipeline: boolean }> };
    };
    assert.equal(docBody.data.items[0]?.patientId, alertRow.patient_id);
    assert.equal(docBody.data.items[0]?.bypassedAiPipeline, true);

    const supRes = await fetch(`${srv.baseUrl}/api/v1/alerts/priority`, {
      headers: { Cookie: supCookie },
    });
    assert.equal(supRes.status, 200);
    const supBody = (await supRes.json()) as {
      data: { items: Array<{ patientId?: string; alertReasons: string[] }> };
    };
    assert.equal(supBody.data.items[0]?.patientId, undefined);
    assert.equal(supBody.data.items[0]?.alertReasons.length, 0);
  } finally {
    await srv.close();
  }
});
