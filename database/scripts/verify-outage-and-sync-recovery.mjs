import crypto from "node:crypto";
import path from "node:path";
import { spawn } from "node:child_process";

const BACKEND = "http://127.0.0.1:4000";
const AI_URL = "http://127.0.0.1:8001";

async function jsonReq(url, opts = {}) {
  const res = await fetch(url, opts);
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {}
  return { status: res.status, json, text };
}

async function waitForHealth(url, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(url);
      if (r.ok) return true;
    } catch {}
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

async function main() {
  const report = {};

  // ── 1. Redis Outage Fail-Open Test (isolated ephemeral backend on port 4099) ──
  const deadRedisBackend = spawn(process.execPath, ["website/backend/server.js"], {
    env: {
      ...process.env,
      PORT: "4099",
      REDIS_URL: "redis://127.0.0.1:6399", // unreachable Redis port
      ENABLE_DEV_DEMO_AUTH: "true",
      CORS_ORIGINS: "http://localhost:3000",
    },
    stdio: "ignore",
  });

  try {
    const up = await waitForHealth("http://127.0.0.1:4099/health", 15000);
    if (!up) throw new Error("Ephemeral fail-open backend (:4099) did not start in time");

    const readyRes = await jsonReq("http://127.0.0.1:4099/ready");
    if (readyRes.status !== 200 || !readyRes.json?.data?.ready) {
      throw new Error(`Expected /ready=200 during Redis outage, got ${readyRes.status} ${readyRes.text}`);
    }

    const docLogin = await jsonReq("http://127.0.0.1:4099/api/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        identifier: "doctor@swasthsetu.demo",
        password: "DemoDoctor#2026",
        surface: "ANDROID",
      }),
    });
    const docToken = docLogin.json?.data?.accessToken;
    const ov = await jsonReq("http://127.0.0.1:4099/api/v1/doctor/overview", {
      headers: { Authorization: `Bearer ${docToken}` },
    });
    if (ov.status !== 200 || !ov.json?.ok) {
      throw new Error(`Doctor overview failed during Redis outage: ${ov.status} ${ov.text}`);
    }

    report.redisOutageFailOpen = {
      passed: true,
      readyStatus: readyRes.status,
      readyFlag: readyRes.json.data.ready,
      cacheStatusDuringOutage: readyRes.json.data.cache?.status ?? "down",
      doctorOverviewStatusDuringOutage: ov.status,
    };
  } finally {
    deadRedisBackend.kill("SIGTERM");
  }

  // ── 2. AI Service Outage Fail-Open Test (isolated backend pointing AI_SERVICE_URL to closed port 8099) ──
  const deadAiBackend = spawn(process.execPath, ["website/backend/server.js"], {
    env: {
      ...process.env,
      PORT: "4098",
      AI_SERVICE_URL: "http://127.0.0.1:8099", // unreachable AI port
      ENABLE_DEV_DEMO_AUTH: "true",
      CORS_ORIGINS: "http://localhost:3000",
    },
    stdio: "ignore",
  });

  try {
    const up = await waitForHealth("http://127.0.0.1:4098/health", 15000);
    if (!up) throw new Error("Ephemeral AI-outage backend (:4098) did not start in time");

    const docLogin = await jsonReq("http://127.0.0.1:4098/api/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        identifier: "doctor@swasthsetu.demo",
        password: "DemoDoctor#2026",
        surface: "ANDROID",
      }),
    });
    const docToken = docLogin.json?.data?.accessToken;

    const bootDoc = await jsonReq("http://127.0.0.1:4098/api/v1/portal/villages", {
      headers: { Authorization: `Bearer ${docToken}` },
    });
    const villageId = bootDoc.json?.data?.[0]?.id;

    // Cluster analysis + report generation must fall back deterministically when :8001 is down
    const clusterRes = await jsonReq("http://127.0.0.1:4098/api/v1/analytics/analyze-cluster", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${docToken}` },
      body: JSON.stringify({ villageId, syndromeCategory: "FEVER_CLUSTER" }),
    });
    if (clusterRes.status !== 200 || !clusterRes.json?.ok) {
      throw new Error(`Cluster analysis failed during AI outage: ${clusterRes.status} ${clusterRes.text}`);
    }

    const rptRes = await jsonReq("http://127.0.0.1:4098/api/v1/reports/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${docToken}` },
      body: JSON.stringify({ roleScope: "DOCTOR" }),
    });
    if (rptRes.status !== 200 || !rptRes.json?.ok) {
      throw new Error(`Report generation failed during AI outage: ${rptRes.status} ${rptRes.text}`);
    }

    // Also verify main live AI service (:8001) responds cleanly when healthy
    const aiHealthy = await jsonReq(`${AI_URL}/health`);
    if (aiHealthy.status !== 200 || aiHealthy.json?.determinesPatientRisk !== false) {
      throw new Error(`Live AI health mismatch: ${aiHealthy.status} ${aiHealthy.text}`);
    }

    report.aiOutageAndRecovery = {
      passed: true,
      clusterFallbackStatus: clusterRes.status,
      reportFallbackStatus: rptRes.status,
      liveAiRecoveryHealthStatus: aiHealthy.status,
    };
  } finally {
    deadAiBackend.kill("SIGTERM");
  }

  // ── 3. Interrupted / Partial / Duplicate Mobile Sync Recovery (:4000 -> Supabase) ──
  const ashaLogin = await jsonReq(`${BACKEND}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      identifier: "asha.kavita@swasthsetu.demo",
      password: "DemoAsha#2026",
      surface: "ANDROID",
    }),
  });
  const ashaToken = ashaLogin.json?.data?.accessToken;
  if (!ashaToken) throw new Error("ASHA login failed");

  const boot = await jsonReq(`${BACKEND}/api/v1/mobile/bootstrap`, {
    headers: { Authorization: `Bearer ${ashaToken}` },
  });
  const villageId = boot.json?.data?.villages?.[0]?.id;
  if (!villageId) throw new Error("No village returned from mobile bootstrap");

  const hhUuid = crypto.randomUUID();
  const patUuid = crypto.randomUUID();
  const validVisitUuid = crypto.randomUUID();
  const badVisitUuid = crypto.randomUUID();
  const batch1Uuid = crypto.randomUUID();

  // Batch 1 simulates an interrupted/partial sync:
  // 3 valid records (Household + Patient + RED Visit) + 1 unauthorized village visit (isolated via SAVEPOINT)
  const partialRes = await jsonReq(`${BACKEND}/api/v1/sync/batches`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${ashaToken}` },
    body: JSON.stringify({
      clientBatchUuid: batch1Uuid,
      deviceUuid: "22222222-2222-4222-8222-222222222600",
      clientAppVersion: "1.0.0-recovery-test",
      batchCreatedAtUtc: new Date().toISOString(),
      items: [
        {
          clientEventUuid: hhUuid,
          entityType: "HOUSEHOLD",
          payload: {
            villageId,
            householdLabel: `HH-REC-${hhUuid.slice(0, 4)}`,
            headOfHouseholdName: `Recovery Test ${hhUuid.slice(0, 4)}`,
            minimalAddress: "Ward 2",
          },
        },
        {
          clientEventUuid: patUuid,
          entityType: "HOUSEHOLD_MEMBER",
          payload: {
            householdId: hhUuid,
            villageId,
            fullName: `Recovery Test ${hhUuid.slice(0, 4)}`,
            approxAgeYears: 42,
            gender: "FEMALE",
            categoryCodes: ["GENERAL"],
          },
        },
        {
          clientEventUuid: validVisitUuid,
          entityType: "HEALTH_VISIT",
          payload: {
            patientId: patUuid,
            householdId: hhUuid,
            villageId,
            primaryCategoryCode: "GENERAL",
            recordedAtUtc: new Date().toISOString(),
            originMode: "OFFLINE",
            vitals: [
              { measurementType: "BP_SYSTOLIC", numericValue: 186, unit: "mmHg", measuredAtUtc: new Date().toISOString(), source: "DEVICE_MANUAL" },
              { measurementType: "BP_DIASTOLIC", numericValue: 112, unit: "mmHg", measuredAtUtc: new Date().toISOString(), source: "DEVICE_MANUAL" },
            ],
            symptoms: [{ symptomCode: "CHEST_PAIN", symptomLabel: "Chest Pain" }],
            evaluation: {
              ruleSetId: "00000000-0000-4000-9000-000000000400",
              ruleVersion: "placeholder-dev-v0",
              riskCategory: "CRITICAL",
              screeningRiskLevel: "RED",
              evaluationSource: "LOCAL_DEVICE",
              evaluatedAtUtc: new Date().toISOString(),
              reasons: [{ reasonCode: "RECOVERY_RED", reasonText: "Simulated RED visit during partial sync" }],
            },
          },
        },
        {
          clientEventUuid: badVisitUuid,
          entityType: "HEALTH_VISIT",
          payload: {
            patientId: patUuid,
            householdId: hhUuid,
            villageId: "99999999-9999-4999-8999-999999999999", // Unauthorized village -> SAVEPOINT rejection
            primaryCategoryCode: "GENERAL",
            recordedAtUtc: new Date().toISOString(),
            originMode: "OFFLINE",
            vitals: [],
            symptoms: [],
            evaluation: {
              ruleSetId: "00000000-0000-4000-9000-000000000400",
              ruleVersion: "placeholder-dev-v0",
              riskCategory: "NORMAL",
              screeningRiskLevel: "GREEN",
              evaluationSource: "LOCAL_DEVICE",
              evaluatedAtUtc: new Date().toISOString(),
              reasons: [{ reasonCode: "ROUTINE", reasonText: "Routine" }],
            },
          },
        },
      ],
    }),
  });

  if (
    partialRes.status !== 200 ||
    partialRes.json?.data?.acceptedCount !== 3 ||
    partialRes.json?.data?.rejectedCount !== 1
  ) {
    throw new Error(`Partial batch failed expectations: ${partialRes.status} ${partialRes.text}`);
  }

  // Simulate dropped response on client -> client retries exact same batch1Uuid AND resends validVisitUuid in a new batch
  const replaySameBatch = await jsonReq(`${BACKEND}/api/v1/sync/batches`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${ashaToken}` },
    body: JSON.stringify({
      clientBatchUuid: batch1Uuid,
      deviceUuid: "22222222-2222-4222-8222-222222222600",
      clientAppVersion: "1.0.0-recovery-test",
      batchCreatedAtUtc: new Date().toISOString(),
      items: [
        {
          clientEventUuid: validVisitUuid,
          entityType: "HEALTH_VISIT",
          payload: {
            patientId: patUuid,
            householdId: hhUuid,
            villageId,
            primaryCategoryCode: "GENERAL",
            recordedAtUtc: new Date().toISOString(),
            originMode: "OFFLINE",
            vitals: [],
            symptoms: [],
            evaluation: {
              ruleSetId: "00000000-0000-4000-9000-000000000400",
              ruleVersion: "placeholder-dev-v0",
              riskCategory: "NORMAL",
              screeningRiskLevel: "GREEN",
              evaluationSource: "LOCAL_DEVICE",
              evaluatedAtUtc: new Date().toISOString(),
              reasons: [{ reasonCode: "ROUTINE", reasonText: "Routine" }],
            },
          },
        },
      ],
    }),
  });

  if (replaySameBatch.status !== 200 || !replaySameBatch.json?.ok) {
    throw new Error(`Idempotent replay failed: ${replaySameBatch.status} ${replaySameBatch.text}`);
  }

  // Retry corrected failed item with authorized village in Batch 2
  const retryFixed = await jsonReq(`${BACKEND}/api/v1/sync/batches`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${ashaToken}` },
    body: JSON.stringify({
      clientBatchUuid: crypto.randomUUID(),
      deviceUuid: "22222222-2222-4222-8222-222222222600",
      clientAppVersion: "1.0.0-recovery-test",
      batchCreatedAtUtc: new Date().toISOString(),
      items: [
        {
          clientEventUuid: validVisitUuid, // already accepted earlier -> idempotent no-duplicate
          entityType: "HEALTH_VISIT",
          payload: {
            patientId: patUuid,
            householdId: hhUuid,
            villageId,
            primaryCategoryCode: "GENERAL",
            recordedAtUtc: new Date().toISOString(),
            originMode: "OFFLINE",
            vitals: [],
            symptoms: [],
            evaluation: {
              ruleSetId: "00000000-0000-4000-9000-000000000400",
              ruleVersion: "placeholder-dev-v0",
              riskCategory: "NORMAL",
              screeningRiskLevel: "GREEN",
              evaluationSource: "LOCAL_DEVICE",
              evaluatedAtUtc: new Date().toISOString(),
              reasons: [{ reasonCode: "ROUTINE", reasonText: "Routine" }],
            },
          },
        },
        {
          clientEventUuid: badVisitUuid, // corrected village -> succeeds now
          entityType: "HEALTH_VISIT",
          payload: {
            patientId: patUuid,
            householdId: hhUuid,
            villageId,
            primaryCategoryCode: "GENERAL",
            recordedAtUtc: new Date().toISOString(),
            originMode: "OFFLINE",
            vitals: [
              { measurementType: "TEMPERATURE", numericValue: 98.4, unit: "degF", measuredAtUtc: new Date().toISOString(), source: "DEVICE_MANUAL" },
            ],
            symptoms: [],
            evaluation: {
              ruleSetId: "00000000-0000-4000-9000-000000000400",
              ruleVersion: "placeholder-dev-v0",
              riskCategory: "NORMAL",
              screeningRiskLevel: "GREEN",
              evaluationSource: "LOCAL_DEVICE",
              evaluatedAtUtc: new Date().toISOString(),
              reasons: [{ reasonCode: "ROUTINE", reasonText: "Corrected village retry" }],
            },
          },
        },
      ],
    }),
  });

  if (retryFixed.status !== 200 || retryFixed.json?.data?.acceptedCount !== 2 || retryFixed.json?.data?.rejectedCount !== 0) {
    throw new Error(`Corrected retry failed: ${retryFixed.status} ${retryFixed.text}`);
  }

  report.interruptedSyncRecovery = {
    passed: true,
    partialBatch: {
      acceptedCount: partialRes.json.data.acceptedCount,
      rejectedCount: partialRes.json.data.rejectedCount,
    },
    idempotentBatchReplayStatus: replaySameBatch.status,
    correctedRetry: {
      acceptedCount: retryFixed.json.data.acceptedCount,
      rejectedCount: retryFixed.json.data.rejectedCount,
    },
  };

  console.log(JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
