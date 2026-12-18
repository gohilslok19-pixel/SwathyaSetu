import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { createApp } = require("../../app/backend/dist/src/app.js");
const { loadBackendEnvFiles } = require("../../app/backend/dist/src/config/loadEnvFile.js");
const { createBackendContainer } = require("../../app/backend/dist/src/container.js");

// Load backend / database env files safely (never prints credentials)
loadBackendEnvFiles();
if (!process.env.ENABLE_DEV_DEMO_AUTH) {
  process.env.ENABLE_DEV_DEMO_AUTH = "true";
}

const container = createBackendContainer();
const app = createApp(container);

const server = await new Promise((resolve) => {
  const s = app.listen(0, "127.0.0.1", () => resolve(s));
});

try {
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  // 1. Probe /ready (verifies LIVE Supabase PostgreSQL + LIVE Upstash Redis TLS PING)
  const readyRes = await fetch(`${baseUrl}/ready`);
  const readyJson = await readyRes.json();

  // 2. Test live Redis read/write roundtrip via container.cache
  const cacheWriteOk = await container.cache.setWithTTL("health:e2e:probe", { ok: true }, 30);
  const cacheReadVal = await container.cache.get("health:e2e:probe");
  await container.cache.delete("health:e2e:probe");

  // 3. Authenticate ASHA worker via Android surface -> returns real JWT
  const ashaLogin = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      identifier: "asha.kavita@swasthsetu.demo",
      password: "DemoAsha#2026",
      surface: "ANDROID",
    }),
  });
  const ashaBody = await ashaLogin.json();
  const token = ashaBody?.data?.accessToken;

  // 4. Hit /api/v1/mobile/bootstrap + /api/v1/alerts/priority + /api/v1/rules/active using ASHA JWT against LIVE Postgres
  const [bootRes, alertsRes, rulesRes] = await Promise.all([
    fetch(`${baseUrl}/api/v1/mobile/bootstrap?ruleVersion=1.0.0-draft`, {
      headers: { Authorization: `Bearer ${token}` },
    }),
    fetch(`${baseUrl}/api/v1/alerts/priority`, {
      headers: { Authorization: `Bearer ${token}` },
    }),
    fetch(`${baseUrl}/api/v1/rules/active`, {
      headers: { Authorization: `Bearer ${token}` },
    }),
  ]);

  console.log(
    JSON.stringify({
      readyStatus: readyRes.status,
      ready: readyJson?.data?.ready,
      database: readyJson?.data?.database,
      redis: readyJson?.data?.cache,
      redisRoundtripOk: cacheWriteOk && cacheReadVal?.ok === true,
      androidLoginOk: Boolean(token),
      mobileBootstrapStatus: bootRes.status,
      priorityAlertsStatus: alertsRes.status,
      rulesActiveStatus: rulesRes.status,
    })
  );
} finally {
  await new Promise((resolve) => server.close(resolve));
  await container.db.close();
}
