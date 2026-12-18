import type { DbTransactionManager } from "../connection/dbClient";
import type {
  CreateDoctorAdviceInput,
  CreateDoctorNoteInput,
  HouseholdMemberRecord,
  ReferralRecord,
  ScheduleFollowUpInput,
  TransitionReferralInput,
  TriageQueueFilter,
} from "../contracts/apiContracts";
import type { ActorContext, PaginatedResult } from "../contracts/common";
import { NotFoundError } from "../errors/databaseErrors";
import type {
  AuditRepository,
  PatientRepository,
  ReferralRepository,
} from "../repositories/interfaces";
import { requireAnyRole, requirePhcScope } from "./authorizationGuard";

export class ClinicalWorkflowService {
  constructor(
    private readonly db: DbTransactionManager,
    private readonly referralRepo: ReferralRepository,
    private readonly auditRepo: AuditRepository,
    private readonly patientRepo?: PatientRepository
  ) {}

  /**
   * Reads an authorized clinical member profile and records an immutable access-audit event.
   */
  async viewAuthorizedPatientProfile(
    actor: ActorContext,
    patientId: string,
    workflowContext: string
  ): Promise<HouseholdMemberRecord> {
    requireAnyRole(actor, ["DOCTOR", "ASHA_WORKER", "SYSTEM_ADMIN"], "patient clinical profile");
    if (!this.patientRepo) {
      throw new Error("PatientRepository must be injected to read patient profiles.");
    }

    return this.db.withAuthorizedTransaction(actor, async (tx) => {
      const member = await this.patientRepo!.getMemberById(tx, patientId);
      if (!member) {
        throw new NotFoundError("Patient record not found.", actor.correlationId);
      }

      await this.patientRepo!.recordPatientAccessEvent(
        tx,
        actor,
        member.id,
        "CLINICAL_REVIEW",
        workflowContext
      );

      return member;
    });
  }

  async getDoctorTriageQueue(
    actor: ActorContext,
    filter: TriageQueueFilter
  ): Promise<PaginatedResult<ReferralRecord>> {
    requireAnyRole(actor, ["DOCTOR", "SYSTEM_ADMIN"], "doctor triage queue");
    requirePhcScope(actor, filter.phcId);

    return this.db.withAuthorizedTransaction(actor, (tx) =>
      this.referralRepo.listTriageQueue(tx, filter)
    );
  }

  async transitionReferral(
    actor: ActorContext,
    input: TransitionReferralInput
  ): Promise<ReferralRecord> {
    const actingRole = requireAnyRole(actor, ["DOCTOR", "SYSTEM_ADMIN"], "referral transition");

    return this.db.withAuthorizedTransaction(actor, async (tx) => {
      const updated = await this.referralRepo.transitionStatus(tx, actor, input);
      requirePhcScope(actor, updated.assignedPhcId);

      await this.auditRepo.appendAuditEvent(tx, {
        actorUserId: actor.userId,
        actorRole: actingRole,
        action: `REFERRAL_STATUS_${updated.status}`,
        entityType: "REFERRAL",
        entityId: updated.id,
        reason: input.reason,
        safeMetadata: {
          version: updated.version,
          severity: updated.severity,
        },
        correlationId: actor.correlationId,
      });

      return updated;
    });
  }

  async sendDoctorAdvice(
    actor: ActorContext,
    input: CreateDoctorAdviceInput
  ): Promise<{ id: string }> {
    const actingRole = requireAnyRole(actor, ["DOCTOR", "SYSTEM_ADMIN"], "doctor advice");

    return this.db.withAuthorizedTransaction(actor, async (tx) => {
      const created = await this.referralRepo.createDoctorAdvice(tx, actor, input);

      await this.auditRepo.appendAuditEvent(tx, {
        actorUserId: actor.userId,
        actorRole: actingRole,
        action: "DOCTOR_ADVICE_CREATED",
        entityType: "DOCTOR_ADVICE",
        entityId: created.id,
        safeMetadata: {
          sendToAshaInbox: input.sendToAshaInbox,
          recommendRepeatScreening: input.recommendRepeatScreening,
          recommendPhcAttendance: input.recommendPhcAttendance,
        },
        correlationId: actor.correlationId,
      });

      return created;
    });
  }

  async addDoctorNote(
    actor: ActorContext,
    input: CreateDoctorNoteInput
  ): Promise<{ id: string }> {
    const actingRole = requireAnyRole(actor, ["DOCTOR", "SYSTEM_ADMIN"], "doctor note");

    return this.db.withAuthorizedTransaction(actor, async (tx) => {
      const created = await this.referralRepo.createDoctorNote(tx, actor, input);

      await this.auditRepo.appendAuditEvent(tx, {
        actorUserId: actor.userId,
        actorRole: actingRole,
        action: "DOCTOR_NOTE_ADDED",
        entityType: "DOCTOR_NOTE",
        entityId: created.id,
        safeMetadata: { noteCategory: input.noteCategory },
        correlationId: actor.correlationId,
      });

      return created;
    });
  }

  async scheduleFollowUp(
    actor: ActorContext,
    input: ScheduleFollowUpInput
  ): Promise<{ id: string }> {
    const actingRole = requireAnyRole(
      actor,
      ["DOCTOR", "ASHA_WORKER", "SYSTEM_ADMIN"],
      "follow-up scheduling"
    );

    return this.db.withAuthorizedTransaction(actor, async (tx) => {
      const created = await this.referralRepo.scheduleFollowUp(tx, actor, input);

      await this.auditRepo.appendAuditEvent(tx, {
        actorUserId: actor.userId,
        actorRole: actingRole,
        action: "FOLLOW_UP_SCHEDULED",
        entityType: "FOLLOW_UP",
        entityId: created.id,
        safeMetadata: { dueAtUtc: input.dueAtUtc },
        correlationId: actor.correlationId,
      });

      return created;
    });
  }
}
