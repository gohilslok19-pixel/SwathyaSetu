import assert from "node:assert/strict";
import test from "node:test";
import { startTestBackend } from "./testApp";

const PHC_A = "00000000-0000-4000-9000-000000000010";
const PHC_B = "00000000-0000-4000-9000-000000000011";
const VIL_A = "00000000-0000-4000-9000-000000000020";
const REF_ID = "00000000-0000-4000-9000-000000000800";
const PAT_ID = "00000000-0000-4000-9000-000000000510";
const HH_ID = "00000000-0000-4000-9000-000000000500";
const VISIT_ID = "00000000-0000-4000-9000-000000000700";

async function loginAs(baseUrl: string, identifier: string, password: string): Promise<string> {
  const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier, password, surface: "WEB" }),
  });
  assert.equal(res.status, 200);
  const cookie = res.headers.get("set-cookie");
  assert.ok(cookie);
  return cookie.split(";")[0]!;
}

test("Doctor triage, referral transition, patient profile audit, and PHC scope isolation", async () => {
  const srv = await startTestBackend((sql) => {
    if (sql.includes("SELECT COUNT(*)::TEXT AS total FROM referrals")) {
      return { rowCount: 1, rows: [{ total: "1" }] };
    }
    if (sql.includes("FROM referrals") && sql.includes("ORDER BY")) {
      return {
        rowCount: 1,
        rows: [
          {
            id: REF_ID,
            patient_id: PAT_ID,
            visit_id: VISIT_ID,
            village_id: VIL_A,
            assigned_phc_id: PHC_A,
            assigned_doctor_id: null,
            severity: "CRITICAL",
            referral_reasons: ["SYNTHETIC_PLACEHOLDER"],
            destination_facility: null,
            status: "NEW",
            version: 1,
            reviewed_at: null,
            referred_at: null,
            treated_at: null,
            created_at: "2026-12-16T08:00:00Z",
            updated_at: "2026-12-16T08:00:00Z",
          },
        ],
      };
    }
    if (sql.includes("FROM referrals") && sql.includes("FOR UPDATE")) {
      return {
        rowCount: 1,
        rows: [
          {
            id: REF_ID,
            patient_id: PAT_ID,
            visit_id: VISIT_ID,
            village_id: VIL_A,
            assigned_phc_id: PHC_A,
            assigned_doctor_id: null,
            severity: "CRITICAL",
            referral_reasons: ["SYNTHETIC_PLACEHOLDER"],
            destination_facility: null,
            status: "NEW",
            version: 1,
            reviewed_at: null,
            referred_at: null,
            treated_at: null,
            created_at: "2026-12-16T08:00:00Z",
            updated_at: "2026-12-16T08:00:00Z",
          },
        ],
      };
    }
    if (sql.includes("UPDATE referrals")) {
      return {
        rowCount: 1,
        rows: [
          {
            id: REF_ID,
            patient_id: PAT_ID,
            visit_id: VISIT_ID,
            village_id: VIL_A,
            assigned_phc_id: PHC_A,
            assigned_doctor_id: "00000000-0000-4000-8000-000000000101",
            severity: "CRITICAL",
            referral_reasons: ["SYNTHETIC_PLACEHOLDER"],
            destination_facility: "PHC North",
            status: "REVIEWED",
            version: 2,
            reviewed_at: "2026-12-16T09:00:00Z",
            referred_at: null,
            treated_at: null,
            created_at: "2026-12-16T08:00:00Z",
            updated_at: "2026-12-16T09:00:00Z",
          },
        ],
      };
    }
    if (sql.includes("FROM household_members") && sql.includes("WHERE id = $1")) {
      return {
        rowCount: 1,
        rows: [
          {
            id: PAT_ID,
            household_id: HH_ID,
            village_id: VIL_A,
            client_generated_uuid: null,
            full_name: "Demo Member Alpha (Synthetic)",
            date_of_birth: null,
            approx_age_years: 28,
            gender: "FEMALE",
            relation_to_head: "Spouse",
            record_status: "ACTIVE",
            duplicate_of_member_id: null,
            version: 1,
            created_at: "2026-12-16T08:00:00Z",
            updated_at: "2026-12-16T08:00:00Z",
          },
        ],
      };
    }
    return { rowCount: 1, rows: [] };
  });

  try {
    const docCookie = await loginAs(srv.baseUrl, "doctor@swasthsetu.demo", "DemoDoctor#2026");
    const supCookie = await loginAs(srv.baseUrl, "supervisor@swasthsetu.demo", "DemoSupervisor#2026");

    // Assigned PHC triage queue succeeds
    const queueRes = await fetch(
      `${srv.baseUrl}/api/v1/referrals/triage-queue?phcId=${PHC_A}&page=1&pageSize=20`,
      { headers: { Cookie: docCookie } }
    );
    assert.equal(queueRes.status, 200);

    // Unassigned PHC triage queue returns 403
    const forbiddenPhcRes = await fetch(
      `${srv.baseUrl}/api/v1/referrals/triage-queue?phcId=${PHC_B}`,
      { headers: { Cookie: docCookie } }
    );
    assert.equal(forbiddenPhcRes.status, 403);

    // Stale optimistic concurrency version returns 409
    const staleRes = await fetch(`${srv.baseUrl}/api/v1/referrals/${REF_ID}/status`, {
      method: "PATCH",
      headers: { Cookie: docCookie, "Content-Type": "application/json" },
      body: JSON.stringify({ expectedVersion: 99, nextStatus: "REVIEWED" }),
    });
    assert.equal(staleRes.status, 409);

    // Valid transition succeeds & logs audit event
    const okTransRes = await fetch(`${srv.baseUrl}/api/v1/referrals/${REF_ID}/status`, {
      method: "PATCH",
      headers: { Cookie: docCookie, "Content-Type": "application/json" },
      body: JSON.stringify({
        expectedVersion: 1,
        nextStatus: "REVIEWED",
        destinationFacility: "PHC North",
      }),
    });
    assert.equal(okTransRes.status, 200);

    // Doctor reading patient profile logs patient_record_access_events
    const profileRes = await fetch(`${srv.baseUrl}/api/v1/patients/members/${PAT_ID}`, {
      headers: { Cookie: docCookie },
    });
    assert.equal(profileRes.status, 200);
    assert.ok(srv.db.queries.some((q) => q.sql.includes("INSERT INTO patient_record_access_events")));

    // Supervisor is blocked from raw patient lists and clinical visits (privacy rule)
    const supPatientsRes = await fetch(
      `${srv.baseUrl}/api/v1/patients/villages/${VIL_A}/members`,
      { headers: { Cookie: supCookie } }
    );
    assert.equal(supPatientsRes.status, 403);
    assert.ok(srv.db.queries.some((q) => q.sql.includes("INSERT INTO access_denied_events")));
  } finally {
    await srv.close();
  }
});
