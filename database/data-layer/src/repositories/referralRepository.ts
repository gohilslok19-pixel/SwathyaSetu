import type { DbTransaction } from "../connection/dbClient";
import type {
  CreateDoctorAdviceInput,
  CreateDoctorNoteInput,
  ReferralRecord,
  ScheduleFollowUpInput,
  TransitionReferralInput,
  TriageQueueFilter,
} from "../contracts/apiContracts";
import type { ActorContext, PaginatedResult, ReferralStatus, RiskLevel } from "../contracts/common";
import { ConflictError, NotFoundError } from "../errors/databaseErrors";
import { requirePhcScope } from "../services/authorizationGuard";
import {
  assertIsoUtcTimestamp,
  assertNonEmptyString,
  assertUuid,
  normalizePagination,
} from "../validation/commonValidators";
import {
  validateDoctorAdviceInput,
  validateReferralTransition,
} from "../validation/domainValidators";
import type { ReferralRepository } from "./interfaces";

interface ReferralRow {
  [key: string]: unknown;
  id: string;
  patient_id: string;
  visit_id: string;
  village_id: string;
  assigned_phc_id: string;
  assigned_doctor_id: string | null;
  severity: RiskLevel;
  referral_reasons: string[];
  destination_facility: string | null;
  status: ReferralStatus;
  version: number;
  reviewed_at: string | null;
  referred_at: string | null;
  treated_at: string | null;
  created_at: string;
  updated_at: string;
}

function mapReferral(row: ReferralRow): ReferralRecord {
  return {
    id: row.id,
    patientId: row.patient_id,
    visitId: row.visit_id,
    villageId: row.village_id,
    assignedPhcId: row.assigned_phc_id,
    assignedDoctorId: row.assigned_doctor_id,
    severity: row.severity,
    referralReasons: Array.isArray(row.referral_reasons) ? row.referral_reasons : [],
    destinationFacility: row.destination_facility,
    status: row.status,
    version: row.version,
    reviewedAtUtc: row.reviewed_at,
    referredAtUtc: row.referred_at,
    treatedAtUtc: row.treated_at,
    createdAtUtc: row.created_at,
    updatedAtUtc: row.updated_at,
  };
}

export class PostgresReferralRepository implements ReferralRepository {
  async listTriageQueue(
    tx: DbTransaction,
    filter: TriageQueueFilter
  ): Promise<PaginatedResult<ReferralRecord>> {
    const cleanPhcId = assertUuid(filter.phcId, "phcId");
    const { page, pageSize } = normalizePagination(filter);
    const offset = (page - 1) * pageSize;

    const params: unknown[] = [cleanPhcId];
    const whereParts: string[] = ["assigned_phc_id = $1"];

    if (filter.status) {
      params.push(filter.status);
      whereParts.push(`status = $${params.length}`);
    }
    if (filter.severity) {
      params.push(filter.severity);
      whereParts.push(`severity = $${params.length}`);
    }
    if (filter.villageId) {
      params.push(assertUuid(filter.villageId, "villageId"));
      whereParts.push(`village_id = $${params.length}`);
    }

    const whereClause = whereParts.join(" AND ");

    const countRes = await tx.query<{ total: string }>(
      `SELECT COUNT(*)::TEXT AS total FROM referrals WHERE ${whereClause}`,
      params
    );
    const totalCount = Number.parseInt(countRes.rows[0]?.total ?? "0", 10);

    const dataParams = [...params, pageSize, offset];
    const rowsRes = await tx.query<ReferralRow>(
      `SELECT id, patient_id, visit_id, village_id, assigned_phc_id, assigned_doctor_id,
              severity, referral_reasons, destination_facility, status, version,
              reviewed_at, referred_at, treated_at, created_at, updated_at
       FROM referrals
       WHERE ${whereClause}
       ORDER BY
         CASE severity WHEN 'CRITICAL' THEN 1 WHEN 'WARNING' THEN 2 ELSE 3 END ASC,
         created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      dataParams
    );

    return {
      items: rowsRes.rows.map(mapReferral),
      page,
      pageSize,
      totalCount,
      totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
    };
  }

  /**
   * Transitions referral status safely with row lock, optimistic concurrency version
   * check, state-machine validation, and immutable referral_status_history entry.
   */
  async transitionStatus(
    tx: DbTransaction,
    actor: ActorContext,
    input: TransitionReferralInput
  ): Promise<ReferralRecord> {
    const referralId = assertUuid(input.referralId, "referralId");

    const currentRes = await tx.query<ReferralRow>(
      `SELECT id, patient_id, visit_id, village_id, assigned_phc_id, assigned_doctor_id,
              severity, referral_reasons, destination_facility, status, version,
              reviewed_at, referred_at, treated_at, created_at, updated_at
       FROM referrals
       WHERE id = $1
       FOR UPDATE`,
      [referralId]
    );

    const current = currentRes.rows[0];
    if (!current) {
      throw new NotFoundError("Referral record not found.", actor.correlationId);
    }

    requirePhcScope(actor, current.assigned_phc_id);

    if (current.version !== input.expectedVersion) {
      throw new ConflictError(
        "Referral was updated by another user. Refresh before retrying.",
        actor.correlationId
      );
    }

    validateReferralTransition(current.status, input.nextStatus);

    const updatedRes = await tx.query<ReferralRow>(
      `UPDATE referrals
       SET status = $2::referral_status,
           version = version + 1,
           destination_facility = COALESCE($3, destination_facility),
           assigned_doctor_id = COALESCE(assigned_doctor_id, $4),
           reviewed_at = CASE WHEN $2 = 'REVIEWED' AND reviewed_at IS NULL THEN now() ELSE reviewed_at END,
           referred_at = CASE WHEN $2 = 'REFERRED' AND referred_at IS NULL THEN now() ELSE referred_at END,
           treated_at = CASE WHEN $2 = 'TREATED' AND treated_at IS NULL THEN now() ELSE treated_at END,
           closed_at = CASE WHEN $2 = 'CLOSED' AND closed_at IS NULL THEN now() ELSE closed_at END
       WHERE id = $1 AND version = $5
       RETURNING id, patient_id, visit_id, village_id, assigned_phc_id, assigned_doctor_id,
                 severity, referral_reasons, destination_facility, status, version,
                 reviewed_at, referred_at, treated_at, created_at, updated_at`,
      [
        referralId,
        input.nextStatus,
        input.destinationFacility?.trim() || null,
        actor.userId,
        input.expectedVersion,
      ]
    );

    const updated = updatedRes.rows[0];
    if (!updated) {
      throw new ConflictError("Concurrent modification detected on referral.", actor.correlationId);
    }

    await tx.query(
      `INSERT INTO referral_status_history (
         referral_id, from_status, to_status, changed_by, change_reason, destination_facility
       )
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        referralId,
        current.status,
        input.nextStatus,
        actor.userId,
        input.reason?.trim() || null,
        input.destinationFacility?.trim() || null,
      ]
    );

    return mapReferral(updated);
  }

  async createDoctorAdvice(
    tx: DbTransaction,
    actor: ActorContext,
    input: CreateDoctorAdviceInput
  ): Promise<{ id: string }> {
    const clean = validateDoctorAdviceInput(input);

    if (!actor.roles.includes("SYSTEM_ADMIN")) {
      const scopeRes = await tx.query<{ phc_id: string }>(
        `SELECT v.phc_id
         FROM household_members hm
         JOIN villages v ON v.id = hm.village_id
         WHERE hm.id = $1
         LIMIT 1`,
        [clean.patientId]
      );
      const patientPhcId = scopeRes.rows[0]?.phc_id;
      if (!patientPhcId) {
        throw new NotFoundError("Patient record not found in authorized scope.", actor.correlationId);
      }
      requirePhcScope(actor, patientPhcId);
    }

    const res = await tx.query<{ id: string }>(
      `INSERT INTO doctor_advice (
         patient_id, referral_id, doctor_user_id, target_asha_user_id,
         advice_text, recommend_repeat_screening, recommend_phc_attendance, send_to_asha_inbox
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id`,
      [
        clean.patientId,
        clean.referralId ?? null,
        actor.userId,
        clean.targetAshaUserId,
        clean.adviceText,
        clean.recommendRepeatScreening,
        clean.recommendPhcAttendance,
        clean.sendToAshaInbox,
      ]
    );
    return { id: res.rows[0]!.id };
  }

  async createDoctorNote(
    tx: DbTransaction,
    actor: ActorContext,
    input: CreateDoctorNoteInput
  ): Promise<{ id: string }> {
    const patientId = assertUuid(input.patientId, "patientId");
    const noteText = assertNonEmptyString(input.noteText, "noteText", 4000);

    if (!actor.roles.includes("SYSTEM_ADMIN")) {
      const scopeRes = await tx.query<{ phc_id: string }>(
        `SELECT v.phc_id
         FROM household_members hm
         JOIN villages v ON v.id = hm.village_id
         WHERE hm.id = $1
         LIMIT 1`,
        [patientId]
      );
      const patientPhcId = scopeRes.rows[0]?.phc_id;
      if (!patientPhcId) {
        throw new NotFoundError("Patient record not found in authorized scope.", actor.correlationId);
      }
      requirePhcScope(actor, patientPhcId);
    }

    const res = await tx.query<{ id: string }>(
      `INSERT INTO doctor_notes (
         patient_id, visit_id, referral_id, doctor_user_id, note_category, note_text
       )
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [
        patientId,
        input.visitId ? assertUuid(input.visitId, "visitId") : null,
        input.referralId ? assertUuid(input.referralId, "referralId") : null,
        actor.userId,
        input.noteCategory,
        noteText,
      ]
    );
    return { id: res.rows[0]!.id };
  }

  async scheduleFollowUp(
    tx: DbTransaction,
    actor: ActorContext,
    input: ScheduleFollowUpInput
  ): Promise<{ id: string }> {
    const patientId = assertUuid(input.patientId, "patientId");
    const visitId = assertUuid(input.visitId, "visitId");
    const assignedAshaId = assertUuid(input.assignedAshaId, "assignedAshaId");
    const dueAtUtc = assertIsoUtcTimestamp(input.dueAtUtc, "dueAtUtc");

    const res = await tx.query<{ id: string }>(
      `INSERT INTO follow_ups (
         patient_id, visit_id, referral_id, assigned_asha_id, created_by, due_at
       )
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [
        patientId,
        visitId,
        input.referralId ? assertUuid(input.referralId, "referralId") : null,
        assignedAshaId,
        actor.userId,
        dueAtUtc,
      ]
    );
    return { id: res.rows[0]!.id };
  }
}
