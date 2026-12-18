/**
 * Live end-to-end verification script for Doctor & Supervisor workflows
 * against running Next.js (:3000) -> Express (:4000) -> Supabase + Redis + AI (:8001).
 */
const WEB_BASE = process.env.PORTAL_BASE_URL ?? "http://127.0.0.1:3000";
const API_BASE = `${WEB_BASE}/api/portal`;

async function login(identifier, password) {
  const res = await fetch(`${WEB_BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier, password }),
  });
  const setCookies =
    typeof res.headers.getSetCookie === "function"
      ? res.headers.getSetCookie()
      : [res.headers.get("set-cookie")].filter(Boolean);
  const json = await res.json();
  if (!res.ok || !json.ok) {
    throw new Error(`Login failed for ${identifier}: HTTP ${res.status} ${JSON.stringify(json)}`);
  }
  const cookie = setCookies.map((c) => c.split(";")[0]).join("; ");
  return { cookie, user: json.user ?? json.data };
}

async function req(cookie, method, path, body) {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { Cookie: cookie } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

async function waitForWebReady() {
  for (let i = 0; i < 30; i += 1) {
    try {
      const r = await fetch(`${WEB_BASE}/login`);
      if (r.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`Next.js server at ${WEB_BASE} did not become ready within 30s`);
}

function assertOk(label, res, expectedStatuses = [200]) {
  if (!expectedStatuses.includes(res.status) || !res.json?.ok) {
    throw new Error(`${label} failed: HTTP ${res.status} body=${JSON.stringify(res.json)}`);
  }
  console.log(`PASS ${label} -> HTTP ${res.status}`);
}

async function main() {
  await waitForWebReady();
  console.log(`Web portal ready at ${WEB_BASE}`);

  // ── 1. Doctor Workflows ──
  const doc = await login("doctor@swasthsetu.demo", "DemoDoctor#2026");
  console.log(`Logged in Doctor: ${doc.user?.email ?? doc.user?.role}`);

  assertOk("DOC GET /auth/me", await req(doc.cookie, "GET", "/auth/me"));
  assertOk("DOC GET /doctor/overview", await req(doc.cookie, "GET", "/doctor/overview"));

  const triage = await req(doc.cookie, "GET", "/portal/triage-queue");
  assertOk("DOC GET /portal/triage-queue", triage);

  assertOk("DOC GET /patients/watchlist", await req(doc.cookie, "GET", "/patients/watchlist"));
  assertOk("DOC GET /referrals", await req(doc.cookie, "GET", "/referrals"));
  assertOk("DOC GET /referrals/advice", await req(doc.cookie, "GET", "/referrals/advice"));
  assertOk(
    "DOC GET /analytics/outbreak-insights",
    await req(doc.cookie, "GET", "/analytics/outbreak-insights")
  );

  const villagesRes = await req(doc.cookie, "GET", "/portal/villages");
  assertOk("DOC GET /portal/villages", villagesRes);

  assertOk("DOC GET /search?q=Dev", await req(doc.cookie, "GET", "/search?q=Dev"));
  assertOk("DOC GET /audit?role=DOCTOR", await req(doc.cookie, "GET", "/audit?role=DOCTOR"));

  const firstPatientId = triage.json.data?.[0]?.id;
  if (firstPatientId) {
    assertOk(
      `DOC GET /patients/${firstPatientId}`,
      await req(doc.cookie, "GET", `/patients/${encodeURIComponent(firstPatientId)}`)
    );

    const adviceMarker = `Synthetic integration check (${new Date().toISOString()})`;
    const createdAdvice = await req(doc.cookie, "POST", "/portal/referrals/advice", {
      patientId: firstPatientId,
      adviceText: adviceMarker,
      recommendRepeatScreening: true,
      recommendPhcAttendance: false,
      sendToAshaInbox: true,
      actorName: "Dr. Integration Verify",
    });
    assertOk("DOC POST /portal/referrals/advice", createdAdvice, [201]);

    const adviceList = await req(doc.cookie, "GET", "/referrals/advice");
    assertOk("DOC GET /referrals/advice (post-create)", adviceList);
    if (!adviceList.json.data.some((a) => a.id === createdAdvice.json.data.id)) {
      throw new Error("Created doctor advice not visible in GET /referrals/advice");
    }
  }

  const firstVillageId = villagesRes.json.data?.[0]?.id;
  if (firstVillageId) {
    assertOk(
      "DOC POST /analytics/analyze-cluster",
      await req(doc.cookie, "POST", "/analytics/analyze-cluster", {
        villageId: firstVillageId,
        syndromeCategory: "FEVER_CLUSTER",
        actorName: "Dr. Integration Verify",
      }),
      [200, 201]
    );
  }

  assertOk(
    "DOC POST /reports/generate",
    await req(doc.cookie, "POST", "/reports/generate", { roleScope: "DOCTOR" }),
    [200, 201]
  );

  // RBAC cross-role isolation: Doctor blocked from Supervisor overview
  const docToSup = await req(doc.cookie, "GET", "/supervisor/overview");
  if (docToSup.status !== 403) {
    throw new Error(`RBAC Doctor->Supervisor expected 403, got ${docToSup.status}`);
  }
  console.log("PASS RBAC Doctor -> /supervisor/overview -> HTTP 403");

  // ── 2. Supervisor Workflows ──
  const sup = await login("supervisor@swasthsetu.demo", "DemoSupervisor#2026");
  console.log(`Logged in Supervisor: ${sup.user?.role}`);

  assertOk("SUP GET /auth/me", await req(sup.cookie, "GET", "/auth/me"));
  assertOk("SUP GET /supervisor/overview", await req(sup.cookie, "GET", "/supervisor/overview"));
  assertOk("SUP GET /portal/villages", await req(sup.cookie, "GET", "/portal/villages"));
  assertOk("SUP GET /supervisor/asha-workers", await req(sup.cookie, "GET", "/supervisor/asha-workers"));
  assertOk(
    "SUP GET /supervisor/doctor-assignments",
    await req(sup.cookie, "GET", "/supervisor/doctor-assignments")
  );
  assertOk(
    "SUP GET /supervisor/response-tasks",
    await req(sup.cookie, "GET", "/supervisor/response-tasks")
  );
  assertOk("SUP GET /supervisor/advisories", await req(sup.cookie, "GET", "/supervisor/advisories"));

  const supSearch = await req(sup.cookie, "GET", "/search?q=Dev");
  assertOk("SUP GET /search?q=Dev", supSearch);
  const patientLeaks = (supSearch.json.data ?? []).filter((item) => item.entityType === "PATIENT");
  if (patientLeaks.length > 0) {
    throw new Error(`Supervisor search leaked ${patientLeaks.length} PATIENT record(s)!`);
  }
  console.log("PASS RBAC Supervisor search PATIENT leak count = 0");

  assertOk("SUP GET /audit?role=SUPERVISOR", await req(sup.cookie, "GET", "/audit?role=SUPERVISOR"));

  if (firstVillageId) {
    assertOk(
      `SUP GET /supervisor/villages/${firstVillageId}`,
      await req(sup.cookie, "GET", `/supervisor/villages/${encodeURIComponent(firstVillageId)}`)
    );

    const assignment = await req(sup.cookie, "POST", "/portal/supervisor/doctor-assignments", {
      assignmentKind: "VILLAGE_CAMP",
      villageId: firstVillageId,
      doctorName: "Dr. Integration Verify",
      scheduledDate: new Date().toISOString().slice(0, 10),
      reason: "Synthetic workflow verification check",
      priority: "MEDIUM",
    });
    assertOk("SUP POST /portal/supervisor/doctor-assignments", assignment, [201]);

    const task = await req(sup.cookie, "POST", "/portal/supervisor/response-tasks", {
      villageId: firstVillageId,
      taskType: "ADDITIONAL_SCREENING",
      title: "Synthetic Verification Task",
      description: "Live API workflow integration verification.",
      ownerName: "Block Supervisor",
      priority: "MEDIUM",
      deadlineDate: new Date().toISOString().slice(0, 10),
    });
    assertOk("SUP POST /portal/supervisor/response-tasks", task, [201]);

    const taskTransition = await req(
      sup.cookie,
      "PATCH",
      `/portal/supervisor/response-tasks/${encodeURIComponent(task.json.data.id)}/status`,
      {
        nextStatus: "IN_PROGRESS",
        completionNotes: "Verified transition",
        actorName: "Block Supervisor",
      }
    );
    assertOk("SUP PATCH /portal/supervisor/response-tasks/:id/status", taskTransition);
  }

  assertOk(
    "SUP PUT /supervisor/escalation-threshold",
    await req(sup.cookie, "PUT", "/supervisor/escalation-threshold", {
      hours: 24,
      actorName: "Block Supervisor",
    })
  );

  assertOk(
    "SUP POST /portal/supervisor/advisories",
    await req(sup.cookie, "POST", "/portal/supervisor/advisories", {
      title: "Synthetic Verification Advisory",
      messageBody: "Live advisory workflow check.",
      priority: "LOW",
      actorName: "Block Supervisor",
    }),
    [201]
  );

  assertOk(
    "SUP POST /reports/generate",
    await req(sup.cookie, "POST", "/reports/generate", { roleScope: "SUPERVISOR" }),
    [200, 201]
  );

  const supToDoc = await req(sup.cookie, "GET", "/doctor/overview");
  if (supToDoc.status !== 403) {
    throw new Error(`RBAC Supervisor->Doctor expected 403, got ${supToDoc.status}`);
  }
  console.log("PASS RBAC Supervisor -> /doctor/overview -> HTTP 403");

  console.log("ALL REAL DOCTOR & SUPERVISOR WORKFLOW CHECKS PASSED!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
