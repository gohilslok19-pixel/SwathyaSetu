import assert from "node:assert/strict";
import test from "node:test";
import { PostgresVisitRepository, type ActorContext, type DbTransaction } from "@swasthsetu/data-layer";
import {
  activateRuleSet,
  approveRuleSet,
  computeRuleSetChecksum,
  evaluateScreeningVisit,
  type ClinicalRuleSetVersion,
} from "@swasthsetu/rule-engine";
import fs from "node:fs";
import path from "node:path";

test("Phase D: @swasthsetu/rule-engine integrates cleanly with PostgresVisitRepository including repeat vitals, activityContext, and duplicate sync protection", async () => {
  const rulesPath = path.resolve(
    process.cwd(),
    "../rule-engine/rules/reference-screening-rules.v1.json"
  );
  const raw = JSON.parse(fs.readFileSync(rulesPath, "utf8")) as ClinicalRuleSetVersion;
  const draft: ClinicalRuleSetVersion = { ...raw, checksumSha256: computeRuleSetChecksum(raw) };
  const reviewer = {
    userId: "00000000-0000-4000-8000-000000000101",
    fullName: "Dr. Meera Deshmukh",
    role: "DOCTOR" as const,
    isAuthorizedClinicalReviewer: true,
  };
  const active = activateRuleSet(
    approveRuleSet(draft, reviewer, "2026-12-17T08:00:00Z"),
    reviewer,
    "2026-12-17T08:30:00Z"
  );

  const evalResult = evaluateScreeningVisit(
    {
      visitClientEventUuid: "00000000-0000-4000-8000-000000007001",
      patient: { dateOfBirth: "1980-01-01", sex: "MALE" },
      recordedAtUtc: "2026-12-17T12:00:00Z",
      originMode: "OFFLINE",
      measurements: [
        {
          measurementType: "BP_SYSTOLIC",
          numericValue: 152,
          unit: "mmHg",
          measuredAtUtc: "2026-12-17T11:45:00Z",
          source: "DEVICE_MANUAL",
          isRepeatMeasurement: false,
        },
        {
          measurementType: "BP_SYSTOLIC",
          numericValue: 132,
          unit: "mmHg",
          measuredAtUtc: "2026-12-17T12:00:00Z",
          source: "DEVICE_MANUAL",
          isRepeatMeasurement: true,
        },
      ],
      symptoms: [],
      activityContext: {
        recent_activity: "FARM_WORK",
        recent_heat_exposure: "MILD",
        minutes_since_activity: 15,
        resting_before_measurement: false,
        symptoms_during_activity: [],
        measurement_quality: "GOOD",
        repeat_measurement_available: true,
        repeat_measurement_time: "2026-12-17T12:00:00Z",
      },
    },
    {
      ruleSet: active,
      evaluationMode: "PRODUCTION_CLINICAL",
      evaluationSource: "LOCAL_DEVICE",
      evaluatedAtUtc: "2026-12-17T12:00:00Z",
    }
  );

  const recordedQueries: Array<{ sql: string; params: readonly unknown[] }> = [];
  let alreadyExists = false;

  const mockTx: DbTransaction = {
    query: async (sql, params = []) => {
      recordedQueries.push({ sql, params });
      if (sql.includes("FROM health_visits") && sql.includes("WHERE client_event_uuid")) {
        if (alreadyExists) {
          return {
            rowCount: 1,
            rows: [
              {
                id: "00000000-0000-4000-9000-000000007701",
                client_event_uuid: evalResult.visitClientEventUuid,
                patient_id: "00000000-0000-4000-9000-000000000510",
                village_id: "00000000-0000-4000-9000-000000000020",
                asha_worker_id: "00000000-0000-4000-8000-000000000301",
                primary_category_code: "GENERAL",
                recorded_at: "2026-12-17T12:00:00Z",
                server_received_at: "2026-12-17T12:01:00Z",
                origin_mode: "OFFLINE",
                record_status: "ACTIVE",
                supersedes_visit_id: null,
              },
            ],
          } as never;
        }
        return { rowCount: 0, rows: [] };
      }
      if (sql.includes("INSERT INTO health_visits")) {
        alreadyExists = true;
        return {
          rowCount: 1,
          rows: [
            {
              id: "00000000-0000-4000-9000-000000007701",
              client_event_uuid: evalResult.visitClientEventUuid,
              patient_id: "00000000-0000-4000-9000-000000000510",
              village_id: "00000000-0000-4000-9000-000000000020",
              asha_worker_id: "00000000-0000-4000-8000-000000000301",
              primary_category_code: "GENERAL",
              recorded_at: "2026-12-17T12:00:00Z",
              server_received_at: "2026-12-17T12:01:00Z",
              origin_mode: "OFFLINE",
              record_status: "ACTIVE",
              supersedes_visit_id: null,
            },
          ],
        } as never;
      }
      if (sql.includes("INSERT INTO risk_evaluations")) {
        return { rowCount: 1, rows: [{ id: "00000000-0000-4000-9000-000000007702" }] } as never;
      }
      return { rowCount: 1, rows: [] };
    },
  };

  const actor: ActorContext = {
    userId: "00000000-0000-4000-8000-000000000301",
    roles: ["ASHA_WORKER"],
    assignedPhcIds: ["00000000-0000-4000-9000-000000000010"],
    assignedVillageIds: ["00000000-0000-4000-9000-000000000020"],
    correlationId: "phase-d-corr-1",
  };

  const visitRepo = new PostgresVisitRepository();
  const payload = {
    clientEventUuid: evalResult.visitClientEventUuid,
    patientId: "00000000-0000-4000-9000-000000000510",
    householdId: "00000000-0000-4000-9000-000000000500",
    villageId: "00000000-0000-4000-9000-000000000020",
    primaryCategoryCode: "GENERAL",
    recordedAtUtc: "2026-12-17T12:00:00Z",
    originMode: "OFFLINE" as const,
    vitals: [
      {
        measurementType: "BP_SYSTOLIC" as const,
        numericValue: 152,
        unit: "mmHg" as const,
        measuredAtUtc: "2026-12-17T11:45:00Z",
        source: "DEVICE_MANUAL" as const,
        isRepeatMeasurement: false,
      },
      {
        measurementType: "BP_SYSTOLIC" as const,
        numericValue: 132,
        unit: "mmHg" as const,
        measuredAtUtc: "2026-12-17T12:00:00Z",
        source: "DEVICE_MANUAL" as const,
        isRepeatMeasurement: true,
      },
    ],
    symptoms: [],
    activityContext: {
      recentActivity: "FARM_WORK" as const,
      recentHeatExposure: "MILD" as const,
      minutesSinceActivity: 15,
      restingBeforeMeasurement: false,
      symptomsDuringActivity: [],
      measurementQuality: "GOOD" as const,
      repeatMeasurementAvailable: true,
      repeatMeasurementTime: "2026-12-17T12:00:00Z",
    },
    evaluation: {
      ruleSetId: active.ruleSetId,
      ruleVersion: evalResult.evidence.ruleVersion,
      riskCategory: evalResult.legacyRiskLevel,
      screeningRiskLevel: evalResult.riskLevel,
      ageGroup: evalResult.evidence.ageGroup,
      ageEstimated: evalResult.evidence.ageEstimated,
      pregnancyOverlayApplied: evalResult.evidence.pregnancyOverlayApplied,
      activityAffectedInterpretation:
        evalResult.evidence.activityInterpretation.activityAffectedInterpretation,
      requiresClinicianInterpretation: evalResult.requiresClinicianInterpretation,
      explanationPayload: evalResult as unknown as Record<string, unknown>,
      evaluationSource: evalResult.evaluationSource,
      evaluatedAtUtc: evalResult.evaluatedAtUtc,
      reasons: evalResult.reasons.map((r) => ({
        reasonCode: r.ruleId,
        reasonText: r.reasonText,
        recordedValueText: r.recordedValueText,
      })),
    },
  };

  const first = await visitRepo.recordVisitWithEvaluation(mockTx, actor, payload);
  assert.equal(first.created, true);
  assert.ok(recordedQueries.some((q) => q.sql.includes("INSERT INTO visit_activity_contexts")));
  assert.ok(recordedQueries.some((q) => q.sql.includes("screening_risk_level")));

  // Duplicate offline sync submission is deduplicated cleanly
  const second = await visitRepo.recordVisitWithEvaluation(mockTx, actor, payload);
  assert.equal(second.created, false);
});
