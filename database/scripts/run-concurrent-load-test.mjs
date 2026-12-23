import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbRoot = path.resolve(__dirname, "..");
const require = createRequire(path.join(dbRoot, "data-layer", "package.json"));
const { Client } = require("pg");

const WEB_BASE = process.env.PORTAL_BASE_URL ?? "http://127.0.0.1:3000";
const BACKEND_BASE = process.env.BACKEND_BASE_URL ?? "http://127.0.0.1:4000";
const TOTAL_USERS = Number.parseInt(process.env.LOAD_USERS ?? "1050", 10);

function loadEnvFile(envPath) {
  const out = {};
  if (!fs.existsSync(envPath)) return out;
  for (const rawLine of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    out[line.slice(0, eq).trim()] = rawLine
      .slice(eq + 1)
      .trim()
      .replace(/^['"]|['"]$/g, "");
  }
  return out;
}

async function loginWeb(identifier, password) {
  const res = await fetch(`${WEB_BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier, password }),
  });
  const setCookies =
    typeof res.headers.getSetCookie === "function"
      ? res.headers.getSetCookie()
      : [res.headers.get("set-cookie")].filter(Boolean);
  if (!res.ok) throw new Error(`Login failed for ${identifier}: ${res.status}`);
  return setCookies.map((c) => c.split(";")[0]).join("; ");
}

async function loginAsha() {
  const res = await fetch(`${BACKEND_BASE}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      identifier: "asha.kavita@swasthsetu.demo",
      password: "DemoAsha#2026",
      surface: "ANDROID",
    }),
  });
  const json = await res.json();
  if (!res.ok || !json.data?.accessToken) throw new Error("ASHA login failed");
  return json.data.accessToken;
}

async function queryDbStats(client) {
  const dbRes = await client.query(`
    SELECT numbackends, xact_commit, xact_rollback, blks_read, blks_hit
    FROM pg_stat_database
    WHERE datname = current_database()
  `);
  const actRes = await client.query(`
    SELECT state, COUNT(*)::int AS count
    FROM pg_stat_activity
    WHERE datname = current_database()
    GROUP BY state
  `);
  return {
    databaseStats: dbRes.rows[0] ?? null,
    activityByState: actRes.rows,
  };
}

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * p));
  return sorted[idx];
}

async function main() {
  const env = loadEnvFile(path.join(dbRoot, ".env"));
  const directUrl = env.DATABASE_DIRECT_URL || env.DATABASE_URL;
  const pgClient = new Client({
    connectionString: directUrl,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 15000,
  });
  await pgClient.connect();

  const [docCookie, supCookie, ashaToken] = await Promise.all([
    loginWeb("doctor@swasthsetu.demo", "DemoDoctor#2026"),
    loginWeb("supervisor@swasthsetu.demo", "DemoSupervisor#2026"),
    loginAsha(),
  ]);

  // Warm cache & measure baseline
  const readyBefore = await (await fetch(`${BACKEND_BASE}/ready`)).json();
  const dbBefore = await queryDbStats(pgClient);

  let midReady = null;
  let midDb = null;

  // Dispatch TOTAL_USERS (1050) simultaneous simulated users in one concurrent Promise.all wave
  const tasks = [];
  const startWall = performance.now();

  for (let i = 0; i < TOTAL_USERS; i += 1) {
    const fakeIp = `10.${20 + Math.floor(i / 65025)}.${Math.floor(i / 255) % 255}.${(i % 250) + 1}`;
    const roleSlot = i % 5;

    let url;
    let headers;
    if (roleSlot === 0) {
      url = `${WEB_BASE}/api/portal/doctor/overview`;
      headers = { Cookie: docCookie, "X-Forwarded-For": fakeIp };
    } else if (roleSlot === 1) {
      url = `${WEB_BASE}/api/portal/portal/triage-queue`;
      headers = { Cookie: docCookie, "X-Forwarded-For": fakeIp };
    } else if (roleSlot === 2) {
      url = `${WEB_BASE}/api/portal/supervisor/overview`;
      headers = { Cookie: supCookie, "X-Forwarded-For": fakeIp };
    } else if (roleSlot === 3) {
      url = `${WEB_BASE}/api/portal/portal/villages`;
      headers = { Cookie: supCookie, "X-Forwarded-For": fakeIp };
    } else {
      url = `${BACKEND_BASE}/api/v1/mobile/bootstrap`;
      headers = { Authorization: `Bearer ${ashaToken}`, "X-Forwarded-For": fakeIp };
    }

    tasks.push(
      (async () => {
        const t0 = performance.now();
        try {
          const r = await fetch(url, { headers, signal: AbortSignal.timeout(30000) });
          await r.arrayBuffer();
          return { ok: r.status === 200, status: r.status, ms: performance.now() - t0 };
        } catch {
          return { ok: false, status: 0, ms: performance.now() - t0 };
        }
      })()
    );
  }

  // Probe live pool & DB utilization mid-burst (~250ms after wave launch)
  const midProbe = new Promise((resolve) => {
    setTimeout(async () => {
      try {
        const [rJson, dJson] = await Promise.all([
          fetch(`${BACKEND_BASE}/ready`).then((r) => r.json()),
          queryDbStats(pgClient),
        ]);
        midReady = rJson?.data ?? null;
        midDb = dJson;
      } catch {}
      resolve();
    }, 250);
  });

  const [results] = await Promise.all([Promise.all(tasks), midProbe]);
  const totalWallMs = Math.round(performance.now() - startWall);

  const readyAfter = await (await fetch(`${BACKEND_BASE}/ready`)).json();
  const dbAfter = await queryDbStats(pgClient);
  await pgClient.end();

  const latencies = results.map((r) => Math.round(r.ms)).sort((a, b) => a - b);
  const okCount = results.filter((r) => r.ok).length;
  const errCount = results.length - okCount;
  const statusCounts = {};
  for (const r of results) {
    statusCounts[r.status] = (statusCounts[r.status] ?? 0) + 1;
  }

  const avgMs = Math.round(
    results.reduce((acc, r) => acc + r.ms, 0) / Math.max(1, results.length)
  );
  const rps = Number(((results.length / Math.max(1, totalWallMs)) * 1000).toFixed(1));

  console.log(
    JSON.stringify(
      {
        environmentNote:
          "Measured against local Next.js (:3000) + Express (:4000) + configured remote Supabase PostgreSQL & Upstash Redis instance (not isolated dedicated staging cloud hardware)",
        concurrentSimulatedUsers: results.length,
        totalWallMs,
        requestsPerSecond: rps,
        succeeded200: okCount,
        errorCount: errCount,
        errorRatePct: Number(((errCount / results.length) * 100).toFixed(3)),
        statusCounts,
        latencyMs: {
          min: latencies[0],
          p50: percentile(latencies, 0.5),
          avg: avgMs,
          p95: percentile(latencies, 0.95),
          p99: percentile(latencies, 0.99),
          max: latencies[latencies.length - 1],
        },
        databaseUtilization: {
          poolBefore: readyBefore?.data?.database?.pool ?? null,
          poolDuringBurst: midReady?.database?.pool ?? null,
          poolAfter: readyAfter?.data?.database?.pool ?? null,
          dbLatencyBeforeMs: readyBefore?.data?.database?.latencyMs ?? null,
          dbLatencyDuringBurstMs: midReady?.database?.latencyMs ?? null,
          dbLatencyAfterMs: readyAfter?.data?.database?.latencyMs ?? null,
          pgStatBefore: dbBefore,
          pgStatDuringBurst: midDb,
          pgStatAfter: dbAfter,
        },
      },
      null,
      2
    )
  );

  if (errCount > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
