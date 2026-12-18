import type { DbTransaction } from "../connection/dbClient";
import type {
  CreateDoctorCampAssignmentInput,
  CreateDoctorVillageAssignmentInput,
  CreateIndividualDoctorVisitRequestInput,
  CreateResponseTaskInput,
  PublishAdvisoryInput,
  ResponseTaskRecord,
  TransitionResponseTaskInput,
  VillageAggregateSummary,
  VillageAssignmentRecord,
} from "../contracts/apiContracts";
import type {
  ActorContext,
  AssignmentStatus,
  PaginatedResult,
  PaginationParams,
  PriorityLevel,
  ResponseTaskStatus,
  ResponseTaskType,
} from "../contracts/common";
import { NotFoundError, ValidationError } from "../errors/databaseErrors";
import {
  assertIsoUtcTimestamp,
  assertNonEmptyString,
  assertUuid,
  normalizePagination,
} from "../validation/commonValidators";
import {
  validateDoctorVillageAssignmentInput,
  validateIndividualDoctorVisitRequestInput,
  validateResponseTaskInput,
} from "../validation/domainValidators";
import type { SupervisorRepository } from "./interfaces";

interface VillageAssignmentRow {
  [key: string]: unknown;
  id: string;
  village_id: string;
  phc_id: string;
  doctor_user_id: string;
  status: AssignmentStatus;
  priority: PriorityLevel;
  scheduled_start_at: string;
  created_at: string;
}

interface ResponseTaskRow {
  [key: string]: unknown;
  id: string;
  village_id: string;
  task_type: ResponseTaskType;
  title: string;
  status: ResponseTaskStatus;
  priority: PriorityLevel;
  due_at: string | null;
  created_at: string;
}

interface CoverageSnapshotRow {
  [key: string]: unknown;
  village_id: string;
  snapshot_date: string;
  total_households: number;
  screened_households: number;
  total_visits: number;
  normal_count: number;
  warning_count: number;
  critical_count: number;
  pregnant_screened: number;
  children_screened: number;
  elderly_screened: number;
}

export class PostgresSupervisorRepository implements SupervisorRepository {
  async createDoctorVillageAssignment(
    tx: DbTransaction,
    actor: ActorContext,
    input: CreateDoctorVillageAssignmentInput
  ): Promise<VillageAssignmentRecord> {
    const clean = validateDoctorVillageAssignmentInput(input);
    const res = await tx.query<VillageAssignmentRow>(
      `INSERT INTO doctor_village_assignments (
         village_id, phc_id, doctor_user_id, assigned_by,
         scheduled_start_at, scheduled_end_at, assignment_reason, priority
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, village_id, phc_id, doctor_user_id, status, priority, scheduled_start_at, created_at`,
      [
        clean.villageId,
        clean.phcId,
        clean.doctorUserId,
        actor.userId,
        clean.scheduledStartAtUtc,
        clean.scheduledEndAtUtc ?? null,
        clean.assignmentReason,
        clean.priority,
      ]
    );

    const row = res.rows[0]!;
    return {
      id: row.id,
      villageId: row.village_id,
      phcId: row.phc_id,
      doctorUserId: row.doctor_user_id,
      status: row.status,
      priority: row.priority,
      scheduledStartAtUtc: row.scheduled_start_at,
      createdAtUtc: row.created_at,
    };
  }

  async createDoctorCampAssignment(
    tx: DbTransaction,
    actor: ActorContext,
    input: CreateDoctorCampAssignmentInput
  ): Promise<{ id: string }> {
    const villageId = assertUuid(input.villageId, "villageId");
    const phcId = assertUuid(input.phcId, "phcId");
    const doctorUserId = assertUuid(input.doctorUserId, "doctorUserId");
    const campTitle = assertNonEmptyString(input.campTitle, "campTitle", 160);
    const campLocationLabel = assertNonEmptyString(
      input.campLocationLabel,
      "campLocationLabel",
      160
    );

    const res = await tx.query<{ id: string }>(
      `INSERT INTO doctor_camp_assignments (
         village_id, phc_id, doctor_user_id, organized_by,
         camp_title, camp_location_label, scheduled_date
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7::DATE)
       RETURNING id`,
      [villageId, phcId, doctorUserId, actor.userId, campTitle, campLocationLabel, input.scheduledDate]
    );
    return { id: res.rows[0]!.id };
  }

  async createIndividualDoctorVisitRequest(
    tx: DbTransaction,
    actor: ActorContext,
    input: CreateIndividualDoctorVisitRequestInput
  ): Promise<{ id: string }> {
    const clean = validateIndividualDoctorVisitRequestInput(input);
    const res = await tx.query<{ id: string }>(
      `INSERT INTO individual_doctor_visit_requests (
         patient_id, village_id, referral_id, requested_by, assigned_doctor_id,
         reason_for_exception, cannot_travel_justification, urgency, scheduled_visit_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id`,
      [
        clean.patientId,
        clean.villageId,
        clean.referralId ?? null,
        actor.userId,
        clean.assignedDoctorId ?? null,
        clean.reasonForException,
        clean.cannotTravelJustification,
        clean.urgency,
        clean.scheduledVisitAtUtc ?? null,
      ]
    );
    return { id: res.rows[0]!.id };
  }

  async createResponseTask(
    tx: DbTransaction,
    actor: ActorContext,
    input: CreateResponseTaskInput
  ): Promise<ResponseTaskRecord> {
    const clean = validateResponseTaskInput(input);
    const res = await tx.query<ResponseTaskRow>(
      `INSERT INTO response_tasks (
         village_id, outbreak_analysis_id, related_referral_id, task_type,
         title, description, owner_user_id, created_by, priority, due_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id, village_id, task_type, title, status, priority, due_at, created_at`,
      [
        clean.villageId,
        clean.outbreakAnalysisId ?? null,
        clean.relatedReferralId ?? null,
        clean.taskType,
        clean.title,
        clean.description,
        clean.ownerUserId ?? null,
        actor.userId,
        clean.priority,
        clean.dueAtUtc ?? null,
      ]
    );

    const row = res.rows[0]!;
    return {
      id: row.id,
      villageId: row.village_id,
      taskType: row.task_type,
      title: row.title,
      status: row.status,
      priority: row.priority,
      dueAtUtc: row.due_at,
      createdAtUtc: row.created_at,
    };
  }

  async transitionResponseTask(
    tx: DbTransaction,
    actor: ActorContext,
    input: TransitionResponseTaskInput
  ): Promise<ResponseTaskRecord> {
    const taskId = assertUuid(input.taskId, "taskId");

    const curRes = await tx.query<ResponseTaskRow>(
      `SELECT id, village_id, task_type, title, status, priority, due_at, created_at
       FROM response_tasks
       WHERE id = $1
       FOR UPDATE`,
      [taskId]
    );
    const current = curRes.rows[0];
    if (!current) {
      throw new NotFoundError("Response task not found.", actor.correlationId);
    }

    const updRes = await tx.query<ResponseTaskRow>(
      `UPDATE response_tasks
       SET status = $2::response_task_status,
           completion_notes = COALESCE($3, completion_notes),
           completed_at = CASE WHEN $2 = 'COMPLETED' AND completed_at IS NULL THEN now() ELSE completed_at END
       WHERE id = $1
       RETURNING id, village_id, task_type, title, status, priority, due_at, created_at`,
      [taskId, input.nextStatus, input.notes?.trim() || null]
    );

    await tx.query(
      `INSERT INTO response_task_history (task_id, from_status, to_status, changed_by, notes)
       VALUES ($1, $2, $3, $4, $5)`,
      [taskId, current.status, input.nextStatus, actor.userId, input.notes?.trim() || null]
    );

    const row = updRes.rows[0]!;
    return {
      id: row.id,
      villageId: row.village_id,
      taskType: row.task_type,
      title: row.title,
      status: row.status,
      priority: row.priority,
      dueAtUtc: row.due_at,
      createdAtUtc: row.created_at,
    };
  }

  async publishAdvisory(
    tx: DbTransaction,
    actor: ActorContext,
    input: PublishAdvisoryInput
  ): Promise<{ id: string; recipientCount: number }> {
    const title = assertNonEmptyString(input.title, "title", 180);
    const messageBody = assertNonEmptyString(input.messageBody, "messageBody", 4000);
    const expiresAt = input.expiresAtUtc
      ? assertIsoUtcTimestamp(input.expiresAtUtc, "expiresAtUtc")
      : null;

    if (!input.targets || input.targets.length === 0) {
      throw new ValidationError("At least one advisory target is required.");
    }

    const advRes = await tx.query<{ id: string }>(
      `INSERT INTO advisories (title, message_body, priority, published_by, expires_at)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
      [title, messageBody, input.priority, actor.userId, expiresAt]
    );
    const advisoryId = advRes.rows[0]!.id;

    for (const target of input.targets) {
      await tx.query(
        `INSERT INTO advisory_targets (advisory_id, target_type, target_entity_id)
         VALUES ($1, $2, $3)
         ON CONFLICT (advisory_id, target_type, target_entity_id) DO NOTHING`,
        [advisoryId, target.targetType, assertUuid(target.targetEntityId, "targetEntityId")]
      );
    }

    const uniqueRecipients = Array.from(
      new Set(input.recipientUserIds.map((id) => assertUuid(id, "recipientUserId")))
    );
    for (const recipientId of uniqueRecipients) {
      await tx.query(
        `INSERT INTO advisory_delivery_status (advisory_id, recipient_user_id, delivery_state)
         VALUES ($1, $2, 'PENDING_SYNC')
         ON CONFLICT (advisory_id, recipient_user_id) DO NOTHING`,
        [advisoryId, recipientId]
      );
    }

    return { id: advisoryId, recipientCount: uniqueRecipients.length };
  }

  async getVillageCoverageSnapshots(
    tx: DbTransaction,
    villageIds: readonly string[],
    pagination: PaginationParams
  ): Promise<PaginatedResult<VillageAggregateSummary>> {
    const cleanIds = villageIds.map((id) => assertUuid(id, "villageId"));
    const { page, pageSize } = normalizePagination(pagination);
    if (cleanIds.length === 0) {
      return { items: [], page, pageSize, totalCount: 0, totalPages: 1 };
    }

    const offset = (page - 1) * pageSize;
    const countRes = await tx.query<{ total: string }>(
      `SELECT COUNT(*)::TEXT AS total
       FROM village_coverage_snapshots
       WHERE village_id = ANY($1::uuid[])`,
      [cleanIds]
    );
    const totalCount = Number.parseInt(countRes.rows[0]?.total ?? "0", 10);

    const rowsRes = await tx.query<CoverageSnapshotRow>(
      `SELECT village_id, snapshot_date, total_households, screened_households,
              total_visits, normal_count, warning_count, critical_count,
              pregnant_screened, children_screened, elderly_screened
       FROM village_coverage_snapshots
       WHERE village_id = ANY($1::uuid[])
       ORDER BY snapshot_date DESC, village_id ASC
       LIMIT $2 OFFSET $3`,
      [cleanIds, pageSize, offset]
    );

    return {
      items: rowsRes.rows.map((r) => ({
        villageId: r.village_id,
        snapshotDate: r.snapshot_date,
        totalHouseholds: r.total_households,
        screenedHouseholds: r.screened_households,
        totalVisits: r.total_visits,
        normalCount: r.normal_count,
        warningCount: r.warning_count,
        criticalCount: r.critical_count,
        pregnantScreened: r.pregnant_screened,
        childrenScreened: r.children_screened,
        elderlyScreened: r.elderly_screened,
      })),
      page,
      pageSize,
      totalCount,
      totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
    };
  }
}
