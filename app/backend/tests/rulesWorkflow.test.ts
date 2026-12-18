import assert from "node:assert/strict";
import test from "node:test";
import { startTestBackend } from "./testApp";

test("Rule engine governance, clinical evaluation, and mobile freshness APIs work end-to-end", async () => {
  const srv = await startTestBackend(() => ({ rowCount: 0, rows: [] }));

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

    const ashaLogin = await fetch(`${srv.baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        identifier: "asha.kavita@swasthsetu.demo",
        password: "DemoAsha#2026",
        surface: "ANDROID",
      }),
    });
    const ashaToken = ((await ashaLogin.json()) as { data: { accessToken: string } }).data
      .accessToken;

    // 1. Draft rule set cannot run in PRODUCTION_CLINICAL mode before approval
    const unapprovedEvalRes = await fetch(`${srv.baseUrl}/api/v1/rules/evaluate`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${ashaToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        evaluationMode: "PRODUCTION_CLINICAL",
        visit: {
          visitClientEventUuid: "00000000-0000-4000-8000-000000005001",
          patient: { dateOfBirth: "2026-12-15", sex: "FEMALE" },
          recordedAtUtc: "2026-12-17T10:00:00Z",
          originMode: "OFFLINE",
          measurements: [
            {
              measurementType: "TEMPERATURE",
              numericValue: 38.4,
              unit: "degC",
              measuredAtUtc: "2026-12-17T10:00:00Z",
              source: "DEVICE_MANUAL",
              isRepeatMeasurement: false,
            },
          ],
          symptoms: [],
          activityContext: {
            recent_activity: "RESTING",
            recent_heat_exposure: "NONE",
            minutes_since_activity: null,
            resting_before_measurement: true,
            symptoms_during_activity: [],
            measurement_quality: "GOOD",
            repeat_measurement_available: false,
            repeat_measurement_time: null,
          },
        },
      }),
    });
    assert.equal(unapprovedEvalRes.status, 409);

    // 2. Non-clinical roles (SUPERVISOR / ASHA_WORKER) cannot approve rules
    const supApprove = await fetch(`${srv.baseUrl}/api/v1/rules/approve`, {
      method: "POST",
      headers: { Cookie: supCookie, "Content-Type": "application/json" },
      body: JSON.stringify({ reviewerName: "Supervisor Attempt" }),
    });
    assert.equal(supApprove.status, 403);

    // 3. Doctor approves and activates rule set
    const approveRes = await fetch(`${srv.baseUrl}/api/v1/rules/approve`, {
      method: "POST",
      headers: { Cookie: docCookie, "Content-Type": "application/json" },
      body: JSON.stringify({
        reviewerName: "Dr. Meera Deshmukh",
        medicalRegistrationRef: "MMC-DEMO-01",
      }),
    });
    assert.equal(approveRes.status, 200);
    const approvedData = (await approveRes.json()) as {
      data: { ruleVersion: string; status: string };
    };
    assert.equal(approvedData.data.status, "APPROVED");

    const activateRes = await fetch(`${srv.baseUrl}/api/v1/rules/activate`, {
      method: "POST",
      headers: { Cookie: docCookie, "Content-Type": "application/json" },
      body: JSON.stringify({
        reviewerName: "Dr. Meera Deshmukh",
        ruleVersion: approvedData.data.ruleVersion,
      }),
    });
    assert.equal(activateRes.status, 200);
    const activeData = (await activateRes.json()) as {
      data: { status: string; ruleVersion: string; checksumSha256: string };
    };
    assert.equal(activeData.data.status, "ACTIVE");

    // 4. Now deterministic evaluation succeeds in PRODUCTION_CLINICAL mode (newborn fever -> RED)
    const evalRes = await fetch(`${srv.baseUrl}/api/v1/rules/evaluate`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${ashaToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        evaluationMode: "PRODUCTION_CLINICAL",
        evaluationSource: "LOCAL_DEVICE",
        deviceRuleVersion: "v0.9-stale",
        deviceChecksum: "stale",
        visit: {
          visitClientEventUuid: "00000000-0000-4000-8000-000000005002",
          patient: { dateOfBirth: "2026-12-14", sex: "FEMALE" },
          recordedAtUtc: "2026-12-17T10:00:00Z",
          originMode: "OFFLINE",
          measurements: [
            {
              measurementType: "TEMPERATURE",
              numericValue: 38.4,
              unit: "degC",
              measuredAtUtc: "2026-12-17T10:00:00Z",
              source: "DEVICE_MANUAL",
              isRepeatMeasurement: false,
            },
          ],
          symptoms: [],
          activityContext: {
            recent_activity: "RESTING",
            recent_heat_exposure: "NONE",
            minutes_since_activity: null,
            resting_before_measurement: true,
            symptoms_during_activity: [],
            measurement_quality: "GOOD",
            repeat_measurement_available: false,
            repeat_measurement_time: null,
          },
        },
      }),
    });
    assert.equal(evalRes.status, 200);
    const evalBody = (await evalRes.json()) as {
      data: {
        riskLevel: string;
        legacyRiskLevel: string;
        staleRuleWarning?: { isStale: boolean };
        evidence: { ruleVersion: string; ageGroup: string };
      };
    };
    assert.equal(evalBody.data.riskLevel, "RED");
    assert.equal(evalBody.data.legacyRiskLevel, "CRITICAL");
    assert.equal(evalBody.data.evidence.ageGroup, "NEWBORN");
    assert.equal(evalBody.data.staleRuleWarning?.isStale, true);

    // 5. Mobile bootstrap detects stale device bundle
    const bootstrapRes = await fetch(
      `${srv.baseUrl}/api/v1/mobile/bootstrap?ruleVersion=old-v0&ruleChecksum=mismatch`,
      { headers: { Authorization: `Bearer ${ashaToken}` } }
    );
    assert.equal(bootstrapRes.status, 200);
    const bootBody = (await bootstrapRes.json()) as {
      data: {
        ruleBundleStatus: {
          hasActiveRuleSet: boolean;
          activeRuleVersion: string;
          freshness: { isStale: boolean };
        };
      };
    };
    assert.equal(bootBody.data.ruleBundleStatus.hasActiveRuleSet, true);
    assert.equal(bootBody.data.ruleBundleStatus.freshness.isStale, true);
  } finally {
    await srv.close();
  }
});
