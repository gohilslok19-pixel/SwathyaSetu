import assert from "node:assert/strict";
import test from "node:test";
import { HttpPortalService } from "../src/services/http/httpPortalService";

test("HttpPortalService sends role-scoped API requests and surfaces safe backend error messages", async () => {
  const calls: Array<{ url: string; method: string; body?: string }> = [];
  const fakeFetch: typeof fetch = async (input, init) => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });

    if (String(input).includes("error-case")) {
      return new Response(
        JSON.stringify({ ok: false, error: { code: "FORBIDDEN", message: "Access denied" } }),
        { status: 403, headers: { "Content-Type": "application/json" } }
      );
    }

    if (String(input).includes("/analytics/analyze-cluster")) {
      return new Response(
        JSON.stringify({
          ok: true,
          data: {
            analysisId: "an-1",
            villageId: "vil-1",
            villageName: "Ramnagar",
            syndromeCategory: "FEVER_CLUSTER",
            periodLabel: "Last 7 Days",
            observedCountDisplay: "8",
            smallCellSuppressed: false,
            baselineMean: 3,
            zScore: 3.33,
            anomalyRatio: 2.67,
            attackRatePer1000: 3.6,
            signalLevel: "ELEVATED_ANOMALY",
            narrative: "Cluster summary",
            narrativeSource: "GEMINI_PRIVACY_GATED",
            aiSupportLabel: "Screening insight; clinical verification required.",
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({
        ok: true,
        data: { dataSourceMode: "api", kpis: { totalScreened: 12 }, recentCriticalCases: [], referralCounts: { NEW: 0, REVIEWED: 0, REFERRED: 0, TREATED: 0 }, villageConcerns: [] },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  };

  const svc = new HttpPortalService("http://localhost:4000", fakeFetch);
  const overview = await svc.getDoctorOverview();
  assert.equal(overview.dataSourceMode, "api");
  assert.equal(calls[0]?.url, "http://localhost:4000/api/v1/doctor/overview");

  // BFF relative proxy URL rewrites /api/v1 -> /api/portal
  const bffSvc = new HttpPortalService("/api/portal", fakeFetch);
  const aiRes = await bffSvc.runAiClusterAnalysis({
    villageId: "vil-1",
    syndromeCategory: "FEVER_CLUSTER",
    actorName: "Dr. Test",
  });
  assert.equal(calls[1]?.url, "/api/portal/analytics/analyze-cluster");
  assert.equal(aiRes.narrativeSource, "GEMINI_PRIVACY_GATED");

  await assert.rejects(
    svc.getPatientDetail("error-case"),
    /Access denied/
  );
});

test("HttpPortalService deduplicates GETs, serves warm cache, and invalidates on mutations", async () => {
  let getOverviewCount = 0;
  const fakeFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    const method = (init?.method ?? "GET").toUpperCase();
    if (url.includes("/doctor/overview") && method === "GET") {
      getOverviewCount += 1;
      return new Response(
        JSON.stringify({
          ok: true,
          data: {
            dataSourceMode: "api",
            kpis: { totalScreened: 10 + getOverviewCount },
            recentCriticalCases: [],
            referralCounts: { NEW: 0, REVIEWED: 0, REFERRED: 0, TREATED: 0 },
            villageConcerns: [],
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({
        ok: true,
        data: { id: "adv-1", patientId: "p-1" },
      }),
      { status: 201, headers: { "Content-Type": "application/json" } }
    );
  };

  const svc = new HttpPortalService("/api/portal", fakeFetch);
  // Concurrent identical GETs share one HTTP fetch
  const [a, b] = await Promise.all([svc.getDoctorOverview(), svc.getDoctorOverview()]);
  assert.equal(getOverviewCount, 1);
  assert.equal(a.kpis.totalScreened, 11);
  assert.equal(b.kpis.totalScreened, 11);

  // Subsequent GET within TTL uses warm cache
  const c = await svc.getDoctorOverview();
  assert.equal(getOverviewCount, 1);
  assert.equal(c.kpis.totalScreened, 11);

  // Mutation invalidates cache immediately
  await svc.sendDoctorAdvice({
    patientId: "p-1",
    adviceText: "Repeat screening",
    recommendRepeatScreening: true,
    recommendPhcAttendance: false,
    sendToAshaInbox: true,
    actorName: "Dr. Test",
  });
  const d = await svc.getDoctorOverview();
  assert.equal(getOverviewCount, 2);
  assert.equal(d.kpis.totalScreened, 12);
});
