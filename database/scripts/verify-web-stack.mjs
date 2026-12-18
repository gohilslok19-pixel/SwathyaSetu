import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, "../..");
const require = createRequire(import.meta.url);

const { createApp } = require("../../app/backend/dist/src/app.js");
const { loadBackendEnvFiles } = require("../../app/backend/dist/src/config/loadEnvFile.js");
const { createBackendContainer } = require("../../app/backend/dist/src/container.js");

loadBackendEnvFiles();
process.env.ENABLE_DEV_DEMO_AUTH = "true";
const aiPort = 8011;
process.env.AI_SERVICE_URL = `http://127.0.0.1:${aiPort}`;

// 1. Start live Python FastAPI AI Analyzer & Report Maker
const pyProc = spawn(
  "py",
  ["-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", String(aiPort)],
  {
    cwd: path.join(repoRoot, "website", "ai-analyzer"),
    stdio: ["ignore", "pipe", "pipe"],
  }
);

async function waitForAiHealth() {
  for (let i = 0; i < 30; i += 1) {
    try {
      const r = await fetch(`http://127.0.0.1:${aiPort}/health`);
      if (r.ok) return await r.json();
    } catch {
      // retry
    }
    await new Promise((res) => setTimeout(res, 250));
  }
  throw new Error("Python AI service failed to become ready within timeout.");
}

const container = createBackendContainer();
const app = createApp(container);
const server = await new Promise((resolve) => {
  const s = app.listen(0, "127.0.0.1", () => resolve(s));
});

try {
  const aiHealth = await waitForAiHealth();
  const addr = server.address();
  const backendUrl = `http://127.0.0.1:${addr.port}`;

  // 2. Verify live /ready (Supabase Postgres + Upstash Redis)
  const readyRes = await fetch(`${backendUrl}/ready`);
  const readyJson = await readyRes.json();

  // 3. Login as Doctor & Supervisor
  const docLogin = await fetch(`${backendUrl}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      identifier: "doctor@swasthsetu.demo",
      password: "DemoDoctor#2026",
      surface: "ANDROID",
    }),
  });
  const docToken = (await docLogin.json())?.data?.accessToken;

  const supLogin = await fetch(`${backendUrl}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      identifier: "supervisor@swasthsetu.demo",
      password: "DemoSupervisor#2026",
      surface: "ANDROID",
    }),
  });
  const supToken = (await supLogin.json())?.data?.accessToken;

  // 4. Query Doctor & Supervisor Overviews (populates Redis summary cache + queries live Supabase)
  const docOv = await fetch(`${backendUrl}/api/v1/doctor/overview`, {
    headers: { Authorization: `Bearer ${docToken}` },
  });
  const supOv = await fetch(`${backendUrl}/api/v1/supervisor/overview`, {
    headers: { Authorization: `Bearer ${supToken}` },
  });
  const supOvJson = await supOv.json();
  const firstVillageId = supOvJson?.data?.villages?.[0]?.id;

  // 5. Run live AI Cluster Analyzer (Express -> PostgreSQL -> Python FastAPI -> DB outbreak_analyses + audit)
  const clusterRes = await fetch(`${backendUrl}/api/v1/analytics/analyze-cluster`, {
    method: "POST",
    headers: { Authorization: `Bearer ${docToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      villageId: firstVillageId,
      syndromeCategory: "FEVER_CLUSTER",
    }),
  });
  const clusterJson = await clusterRes.json();

  // 6. Generate Report twice (1st call: Python AI Report Maker + PostgreSQL village_aggregate_reports + Redis write; 2nd call: Redis HIT)
  const rpt1 = await fetch(`${backendUrl}/api/v1/reports/generate`, {
    method: "POST",
    headers: { Authorization: `Bearer ${supToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ roleScope: "SUPERVISOR" }),
  });
  const rpt1Json = await rpt1.json();

  const rpt2 = await fetch(`${backendUrl}/api/v1/reports/generate`, {
    method: "POST",
    headers: { Authorization: `Bearer ${supToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ roleScope: "SUPERVISOR" }),
  });
  const rpt2Json = await rpt2.json();

  console.log(
    JSON.stringify({
      aiServiceHealthy: Boolean(aiHealth?.ok),
      aiDeterminesPatientRisk: aiHealth?.determinesPatientRisk,
      backendReady: readyJson?.data?.ready,
      databaseStatus: readyJson?.data?.database?.status,
      redisAvailable: readyJson?.data?.cache?.available,
      doctorOverviewStatus: docOv.status,
      supervisorOverviewStatus: supOv.status,
      clusterAnalysisOk: Boolean(clusterJson?.ok && clusterJson?.data?.analysisId),
      clusterVillage: clusterJson?.data?.villageName,
      report1GeneratedOk: Boolean(rpt1Json?.ok && rpt1Json?.data?.markdownReport?.includes("SwasthSetu")),
      report1Cached: rpt1Json?.data?.cached,
      report2Cached: rpt2Json?.data?.cached,
    })
  );
} finally {
  pyProc.kill();
  await new Promise((resolve) => server.close(resolve));
  await container.db.close();
}
