import type { DbTransaction } from "../connection/dbClient";
import type { HealthVisitSummary, RecordHealthVisitInput } from "../contracts/apiContracts";
import type { ActorContext, PaginatedResult, PaginationParams } from "../contracts/common";
import { assertUuid, normalizePagination } from "../validation/commonValidators";
import { validateRecordHealthVisitInput } from "../validation/domainValidators";
import type { VisitRepository } from "./interfaces";

interface VisitRow {
  [key: string]: unknown;
  id: string;
  client_event_uuid: string;
  patient_id: string;
  village_id: string;
  asha_worker_id: string;
  primary_category_code: string;
  recorded_at: string;
  server_received_at: string;
  origin_mode: "OFFLINE" | "ONLINE";
  record_status: string;
  supersedes_visit_id: string | null;
}

function mapVisit(row: VisitRow): HealthVisitSummary {
  return {
    id: row.id,
    clientEventUuid: row.client_event_uuid,
    patientId: row.patient_id,
    villageId: row.village_id,
    ashaWorkerId: row.asha_worker_id,
    primaryCategoryCode: row.primary_category_code,
    recordedAtUtc: row.recorded_at,
    serverReceivedAtUtc: row.server_received_at,
    originMode: row.origin_mode,
    recordStatus: row.record_status,
    supersedesVisitId: row.supersedes_visit_id,
  };
}

export class PostgresVisitRepository implements VisitRepository {
  /**
   * Appends a health visit, its typed vitals, symptoms, and versioned risk evaluation
   * inside one transaction. Idempotent on clientEventUuid.
   */
  async recordVisitWithEvaluation(
    tx: DbTransaction,
    actor: ActorContext,
    input: RecordHealthVisitInput
  ): Promise<{ created: boolean; visit: HealthVisitSummary }> {
    const clean = validateRecordHealthVisitInput(input);

    // Idempotent check against client_event_uuid to avoid duplicate offline syncs
    const existingRes = await tx.query<VisitRow>(
      `SELECT id, client_event_uuid, patient_id, village_id, asha_worker_id,
              primary_category_code, recorded_at, server_received_at, origin_mode,
              record_status, supersedes_visit_id
       FROM health_visits
       WHERE client_event_uuid = $1
       LIMIT 1`,
      [clean.clientEventUuid]
    );

    if (existingRes.rows[0]) {
      return { created: false, visit: mapVisit(existingRes.rows[0]) };
    }

    const patientLookup = await tx.query<{ id: string; household_id: string }>(
      `SELECT id, household_id FROM household_members WHERE id = $1 OR client_generated_uuid = $1 LIMIT 1`,
      [clean.patientId]
    );
    const resolvedPatientId = patientLookup.rows[0]?.id ?? clean.patientId;
    const resolvedHouseholdId =
      patientLookup.rows[0]?.household_id ??
      (
        await tx.query<{ id: string }>(
          `SELECT id FROM households WHERE id = $1 OR client_generated_uuid = $1 LIMIT 1`,
          [clean.householdId]
        )
      ).rows[0]?.id ??
      clean.householdId;

    const visitRes = await tx.query<VisitRow>(
      `INSERT INTO health_visits (
         client_event_uuid, patient_id, household_id, village_id, asha_worker_id,
         primary_category_code, recorded_at, origin_mode, sync_batch_id, supersedes_visit_id
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id, client_event_uuid, patient_id, village_id, asha_worker_id,
                 primary_category_code, recorded_at, server_received_at, origin_mode,
                 record_status, supersedes_visit_id`,
      [
        clean.clientEventUuid,
        resolvedPatientId,
        resolvedHouseholdId,
        clean.villageId,
        actor.userId,
        clean.primaryCategoryCode,
        clean.recordedAtUtc,
        clean.originMode,
        clean.syncBatchId ?? null,
        clean.supersedesVisitId ?? null,
      ]
    );

    const visit = visitRes.rows[0]!;

    for (const vital of clean.vitals) {
      await tx.query(
        `INSERT INTO visit_vitals (
           visit_id, measurement_type, numeric_value, unit, measured_at, source,
           is_repeat_measurement, supersedes_vital_id, measurement_context
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::JSONB)`,
        [
          visit.id,
          vital.measurementType,
          vital.numericValue,
          vital.unit,
          vital.measuredAtUtc,
          vital.source,
          Boolean(vital.isRepeatMeasurement),
          vital.supersedesVitalId ?? null,
          JSON.stringify(vital.measurementContext ?? {}),
        ]
      );
    }

    if (input.activityContext) {
      await tx.query(
        `INSERT INTO visit_activity_contexts (
           visit_id, patient_id, village_id, recent_activity, recent_heat_exposure,
           minutes_since_activity, resting_before_measurement, symptoms_during_activity,
           measurement_quality, repeat_measurement_available, repeat_measurement_time
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          visit.id,
          resolvedPatientId,
          clean.villageId,
          input.activityContext.recentActivity,
          input.activityContext.recentHeatExposure,
          input.activityContext.minutesSinceActivity,
          input.activityContext.restingBeforeMeasurement,
          input.activityContext.symptomsDuringActivity,
          input.activityContext.measurementQuality,
          input.activityContext.repeatMeasurementAvailable,
          input.activityContext.repeatMeasurementTime,
        ]
      );
    }

    for (const symptom of clean.symptoms) {
      await tx.query(
        `INSERT INTO visit_symptoms (visit_id, symptom_code, symptom_label, severity, duration_days)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          visit.id,
          symptom.symptomCode,
          symptom.symptomLabel,
          symptom.severity ?? null,
          symptom.durationDays ?? null,
        ]
      );
    }

    const derivedScreeningLevel =
      input.evaluation.screeningRiskLevel ??
      (clean.evaluation.riskCategory === "CRITICAL"
        ? "RED"
        : clean.evaluation.riskCategory === "WARNING"
          ? "AMBER"
          : "GREEN");

    const evalRes = await tx.query<{ id: string }>(
      `INSERT INTO risk_evaluations (
         visit_id, patient_id, village_id, rule_set_id, rule_version,
         risk_category, screening_risk_level, age_group, age_estimated,
         pregnancy_overlay_applied, activity_affected_interpretation,
         requires_clinician_interpretation, explanation_payload,
         evaluation_source, evaluated_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13::JSONB, $14, $15)
       RETURNING id`,
      [
        visit.id,
        resolvedPatientId,
        clean.villageId,
        clean.evaluation.ruleSetId,
        clean.evaluation.ruleVersion,
        clean.evaluation.riskCategory,
        derivedScreeningLevel,
        input.evaluation.ageGroup ?? null,
        Boolean(input.evaluation.ageEstimated),
        Boolean(input.evaluation.pregnancyOverlayApplied),
        Boolean(input.evaluation.activityAffectedInterpretation),
        Boolean(input.evaluation.requiresClinicianInterpretation),
        input.evaluation.explanationPayload
          ? JSON.stringify(input.evaluation.explanationPayload)
          : null,
        clean.evaluation.evaluationSource,
        clean.evaluation.evaluatedAtUtc,
      ]
    );

    const evalId = evalRes.rows[0]!.id;
    for (const reason of clean.evaluation.reasons) {
      await tx.query(
        `INSERT INTO risk_evaluation_reasons (
           risk_evaluation_id, reason_code, reason_text,
           measurement_type, recorded_value_text, unit
         )
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          evalId,
          reason.reasonCode,
          reason.reasonText,
          reason.measurementType ?? null,
          reason.recordedValueText ?? null,
          reason.unit ?? null,
        ]
      );
    }

    if (derivedScreeningLevel === "RED" || derivedScreeningLevel === "ORANGE") {
      await tx.query(
        `INSERT INTO priority_alert_outbox (
           visit_id, patient_id, village_id, risk_evaluation_id,
           screening_risk_level, alert_reasons, rule_version,
           delivery_status, bypassed_ai_pipeline
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'PENDING', true)
         ON CONFLICT (visit_id, risk_evaluation_id) DO NOTHING`,
        [
          visit.id,
          resolvedPatientId,
          clean.villageId,
          evalId,
          derivedScreeningLevel,
          clean.evaluation.reasons.map((r) => r.reasonText),
          clean.evaluation.ruleVersion,
        ]
      );

      const villagePhcRes = await tx.query<{ phc_id: string }>(
        `SELECT phc_id FROM villages WHERE id = $1 LIMIT 1`,
        [clean.villageId]
      );
      const assignedPhcId = villagePhcRes.rows[0]?.phc_id ?? actor.assignedPhcIds[0] ?? null;
      if (assignedPhcId) {
        const referralSeverity = derivedScreeningLevel === "RED" ? "CRITICAL" : "WARNING";
        const reasonTexts = clean.evaluation.reasons.map((r) => r.reasonText);
        await tx.query(
          `INSERT INTO referrals (
             client_event_uuid, patient_id, visit_id, village_id, risk_evaluation_id,
             severity, referral_reasons, assigned_phc_id, created_by, status, is_synthetic
           )
           SELECT $1, $2, $3, $4, $5, $6::risk_level, $7::jsonb, $8, $9, 'NEW'::referral_status, true
           WHERE NOT EXISTS (SELECT 1 FROM referrals WHERE visit_id = $3 OR client_event_uuid = $1)`,
          [
            clean.clientEventUuid,
            resolvedPatientId,
            visit.id,
            clean.villageId,
            evalId,
            referralSeverity,
            JSON.stringify(
              reasonTexts.length > 0
                ? reasonTexts
                : [`${derivedScreeningLevel} risk detected during field screening`]
            ),
            assignedPhcId,
            actor.userId,
          ]
        );
      }
    }

    if (input.fieldNoteText && input.fieldNoteText.trim() !== "") {
      await tx.query(
        `INSERT INTO visit_notes (visit_id, author_user_id, note_type, note_text)
         VALUES ($1, $2, $3, $4)`,
        [
          visit.id,
          actor.userId,
          clean.supersedesVisitId ? "CORRECTION_REASON" : "FIELD_OBSERVATION",
          input.fieldNoteText.trim(),
        ]
      );
    }

    return { created: true, visit: mapVisit(visit) };
  }

  async listVisitsByPatient(
    tx: DbTransaction,
    patientId: string,
    pagination: PaginationParams
  ): Promise<PaginatedResult<HealthVisitSummary>> {
    const cleanPatientId = assertUuid(patientId, "patientId");
    const { page, pageSize } = normalizePagination(pagination);
    const offset = (page - 1) * pageSize;

    const countRes = await tx.query<{ total: string }>(
      `SELECT COUNT(*)::TEXT AS total FROM health_visits WHERE patient_id = $1`,
      [cleanPatientId]
    );
    const totalCount = Number.parseInt(countRes.rows[0]?.total ?? "0", 10);

    const rowsRes = await tx.query<VisitRow>(
      `SELECT id, client_event_uuid, patient_id, village_id, asha_worker_id,
              primary_category_code, recorded_at, server_received_at, origin_mode,
              record_status, supersedes_visit_id
       FROM health_visits
       WHERE patient_id = $1
       ORDER BY recorded_at DESC
       LIMIT $2 OFFSET $3`,
      [cleanPatientId, pageSize, offset]
    );

    return {
      items: rowsRes.rows.map(mapVisit),
      page,
      pageSize,
      totalCount,
      totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
    };
  }
}
