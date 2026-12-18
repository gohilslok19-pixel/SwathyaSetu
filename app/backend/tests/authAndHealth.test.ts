import assert from "node:assert/strict";
import test from "node:test";
import { startTestBackend } from "./testApp";

test("Health and readiness probes respond with safe envelopes", async () => {
  const srv = await startTestBackend();
  try {
    const healthRes = await fetch(`${srv.baseUrl}/health`);
    assert.equal(healthRes.status, 200);
    assert.ok(healthRes.headers.get("x-correlation-id"));
    const healthBody = (await healthRes.json()) as { ok: boolean; data: { status: string } };
    assert.equal(healthBody.ok, true);
    assert.equal(healthBody.data.status, "ok");

    const readyRes = await fetch(`${srv.baseUrl}/ready`);
    assert.equal(readyRes.status, 200);
    const readyBody = (await readyRes.json()) as {
      ok: boolean;
      data: { ready: boolean; database: { status: string } };
    };
    assert.equal(readyBody.data.ready, true);
    assert.equal(readyBody.data.database.status, "up");
  } finally {
    await srv.close();
  }
});

test("Web login uses HTTP-only cookie, ignores client role tampering, and logout revokes token", async () => {
  const srv = await startTestBackend();
  try {
    const loginRes = await fetch(`${srv.baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        identifier: "doctor@swasthsetu.demo",
        password: "DemoDoctor#2026",
        surface: "WEB",
        role: "SUPERVISOR", // Tampering attempt must be ignored
      }),
    });

    assert.equal(loginRes.status, 200);
    const setCookie = loginRes.headers.get("set-cookie");
    assert.ok(setCookie && setCookie.includes("swasthsetu_access_token="));
    assert.ok(setCookie.toLowerCase().includes("httponly"));

    const loginJson = (await loginRes.json()) as {
      ok: boolean;
      data: { accessToken?: string; user: { roles: string[] } };
    };
    // Web login must not return raw token in JSON
    assert.equal(loginJson.data.accessToken, undefined);
    assert.deepEqual(loginJson.data.user.roles, ["DOCTOR"]);

    const cookiePair = setCookie.split(";")[0]!;

    // /me succeeds with valid HTTP-only cookie
    const meRes = await fetch(`${srv.baseUrl}/api/v1/auth/me`, {
      headers: { Cookie: cookiePair },
    });
    assert.equal(meRes.status, 200);

    // Logout revokes token jti
    const logoutRes = await fetch(`${srv.baseUrl}/api/v1/auth/logout`, {
      method: "POST",
      headers: { Cookie: cookiePair },
    });
    assert.equal(logoutRes.status, 200);

    // Reusing logged-out cookie fails with 401
    const afterLogoutRes = await fetch(`${srv.baseUrl}/api/v1/auth/me`, {
      headers: { Cookie: cookiePair },
    });
    assert.equal(afterLogoutRes.status, 401);
  } finally {
    await srv.close();
  }
});

test("Android login returns bearer token and invalid credentials fail with 401", async () => {
  const srv = await startTestBackend();
  try {
    const badRes = await fetch(`${srv.baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        identifier: "asha.kavita@swasthsetu.demo",
        password: "WrongPassword",
        surface: "ANDROID",
      }),
    });
    assert.equal(badRes.status, 401);

    const okRes = await fetch(`${srv.baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        identifier: "asha.kavita@swasthsetu.demo",
        password: "DemoAsha#2026",
        surface: "ANDROID",
      }),
    });
    assert.equal(okRes.status, 200);
    const json = (await okRes.json()) as {
      data: { accessToken?: string; user: { roles: string[] } };
    };
    assert.ok(json.data.accessToken);
    assert.deepEqual(json.data.user.roles, ["ASHA_WORKER"]);

    // Tampered bearer token rejected
    const tampered = `${json.data.accessToken}tamper`;
    const meRes = await fetch(`${srv.baseUrl}/api/v1/auth/me`, {
      headers: { Authorization: `Bearer ${tampered}` },
    });
    assert.equal(meRes.status, 401);
  } finally {
    await srv.close();
  }
});
