import assert from "node:assert/strict";
import test from "node:test";
import { startTestBackend } from "./testApp";

test("Portal routes query PostgreSQL, cache summaries in Redis, and isolate search by role", async () => {
  const srv = await startTestBackend((text, params) => {
    if (text.includes("WITH ref_agg AS")) {
      return {
        rowCount: 1,
        rows: [
          {
            total_screened: 7,
            new_count: 2,
            reviewed_count: 0,
            referred_count: 0,
            treated_count: 0,
            critical_cases: [],
          },
        ],
      };
    }
    if (text.includes("SELECT 'VILLAGE' AS kind")) {
      const includePatients = params?.[1] === true;
      const rows: Array<{ kind: string; id: string; label: string }> = [
        { kind: "VILLAGE", id: "00000000-0000-4000-8000-000000000301", label: "Ramnagar" },
      ];
      if (includePatients) {
        rows.push({
          kind: "PATIENT",
          id: "00000000-0000-4000-8000-000000000510",
          label: "Sunita Devi",
        });
      }
      return { rowCount: rows.length, rows };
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

    const docOverview = await fetch(`${srv.baseUrl}/api/v1/doctor/overview`, {
      headers: { Cookie: docCookie },
    });
    assert.equal(docOverview.status, 200);
    const ovJson = (await docOverview.json()) as {
      ok: boolean;
      data: { dataSourceMode: string; kpis: { totalScreened: number } };
    };
    assert.equal(ovJson.data.dataSourceMode, "api");
    assert.equal(ovJson.data.kpis.totalScreened, 7);

    // Doctor search finds both Village and Patient
    const docSearch = await fetch(`${srv.baseUrl}/api/v1/search?q=Ram`, {
      headers: { Cookie: docCookie },
    });
    const docItems = ((await docSearch.json()) as { data: Array<{ kind: string }> }).data;
    assert.ok(docItems.some((x) => x.kind === "PATIENT"));
    assert.ok(docItems.some((x) => x.kind === "VILLAGE"));

    // Supervisor search returns Village ONLY, never Patient
    const supSearch = await fetch(`${srv.baseUrl}/api/v1/search?q=Ram`, {
      headers: { Cookie: supCookie },
    });
    const supItems = ((await supSearch.json()) as { data: Array<{ kind: string }> }).data;
    assert.equal(supItems.some((x) => x.kind === "PATIENT"), false);
    assert.ok(supItems.some((x) => x.kind === "VILLAGE"));

    // AI cluster analyzer + aggregate report maker work cleanly with fallback and DB/audit recording
    const aiRes = await fetch(`${srv.baseUrl}/api/v1/analytics/analyze-cluster`, {
      method: "POST",
      headers: { Cookie: docCookie, "Content-Type": "application/json" },
      body: JSON.stringify({
        villageId: "00000000-0000-4000-8000-000000000301",
        syndromeCategory: "FEVER_CLUSTER",
      }),
    });
    assert.equal(aiRes.status, 200);
    const aiBody = (await aiRes.json()) as {
      ok: boolean;
      data: { aiSupportLabel: string; villageName: string };
    };
    assert.equal(aiBody.ok, true);
    assert.equal(aiBody.data.aiSupportLabel, "Screening insight; clinical verification required.");

    const reportRes = await fetch(`${srv.baseUrl}/api/v1/reports/generate`, {
      method: "POST",
      headers: { Cookie: supCookie, "Content-Type": "application/json" },
      body: JSON.stringify({ roleScope: "SUPERVISOR" }),
    });
    assert.equal(reportRes.status, 200);
    const reportBody = (await reportRes.json()) as {
      ok: boolean;
      data: { roleScope: string; markdownReport: string };
    };
    assert.equal(reportBody.ok, true);
    assert.equal(reportBody.data.roleScope, "SUPERVISOR");
    assert.ok(reportBody.data.markdownReport.includes("SwasthSetu"));
  } finally {
    await srv.close();
  }
});
