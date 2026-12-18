import type { DbTransactionManager } from "../connection/dbClient";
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
import type { ActorContext, PaginatedResult, PaginationParams } from "../contracts/common";
import type { AuditRepository, SupervisorRepository } from "../repositories/interfaces";
import { requireAnyRole, requirePhcScope, requireVillageScope } from "./authorizationGuard";

export class SupervisorOpsService {
  constructor(
    private readonly db: DbTransactionManager,
    private readonly supervisorRepo: SupervisorRepository,
    private readonly auditRepo: AuditRepository
  ) {}

  async assignDoctorToVillage(
    actor: ActorContext,
    input: CreateDoctorVillageAssignmentInput
  ): Promise<VillageAssignmentRecord> {
    const actingRole = requireAnyRole(
      actor,
      ["SUPERVISOR", "SYSTEM_ADMIN"],
      "doctor village assignment"
    );
    requireVillageScope(actor, input.villageId);
    requirePhcScope(actor, input.phcId);

    return this.db.withAuthorizedTransaction(actor, async (tx) => {
      const assignment = await this.supervisorRepo.createDoctorVillageAssignment(
        tx,
        actor,
        input
      );

      await this.auditRepo.appendAuditEvent(tx, {
        actorUserId: actor.userId,
        actorRole: actingRole,
        action: "DOCTOR_VILLAGE_ASSIGNED",
        entityType: "DOCTOR_VILLAGE_ASSIGNMENT",
        entityId: assignment.id,
        reason: input.assignmentReason,
        safeMetadata: {
          villageId: assignment.villageId,
          priority: assignment.priority,
        },
        correlationId: actor.correlationId,
      });

      return assignment;
    });
  }

  /**
   * Exceptional individual critical-patient visit workflow (used only when
   * patient cannot safely travel to PHC).
   */
  async requestIndividualDoctorVisit(
    actor: ActorContext,
    input: CreateIndividualDoctorVisitRequestInput
  ): Promise<{ id: string }> {
    const actingRole = requireAnyRole(
      actor,
      ["SUPERVISOR", "DOCTOR", "SYSTEM_ADMIN"],
      "individual doctor visit request"
    );
    requireVillageScope(actor, input.villageId);

    return this.db.withAuthorizedTransaction(actor, async (tx) => {
      const created = await this.supervisorRepo.createIndividualDoctorVisitRequest(
        tx,
        actor,
        input
      );

      await this.auditRepo.appendAuditEvent(tx, {
        actorUserId: actor.userId,
        actorRole: actingRole,
        action: "INDIVIDUAL_DOCTOR_VISIT_REQUESTED",
        entityType: "INDIVIDUAL_DOCTOR_VISIT_REQUEST",
        entityId: created.id,
        reason: input.reasonForException,
        safeMetadata: {
          isExceptionalVisit: true,
          urgency: input.urgency,
          villageId: input.villageId,
        },
        correlationId: actor.correlationId,
      });

      return created;
    });
  }

  async createResponseTask(
    actor: ActorContext,
    input: CreateResponseTaskInput
  ): Promise<ResponseTaskRecord> {
    const actingRole = requireAnyRole(actor, ["SUPERVISOR", "SYSTEM_ADMIN"], "response task");
    requireVillageScope(actor, input.villageId);

    return this.db.withAuthorizedTransaction(actor, async (tx) => {
      const task = await this.supervisorRepo.createResponseTask(tx, actor, input);

      await this.auditRepo.appendAuditEvent(tx, {
        actorUserId: actor.userId,
        actorRole: actingRole,
        action: "RESPONSE_TASK_CREATED",
        entityType: "RESPONSE_TASK",
        entityId: task.id,
        safeMetadata: {
          taskType: task.taskType,
          priority: task.priority,
          villageId: task.villageId,
        },
        correlationId: actor.correlationId,
      });

      return task;
    });
  }

  async scheduleDoctorCamp(
    actor: ActorContext,
    input: CreateDoctorCampAssignmentInput
  ): Promise<{ id: string }> {
    const actingRole = requireAnyRole(
      actor,
      ["SUPERVISOR", "SYSTEM_ADMIN"],
      "doctor camp assignment"
    );
    requireVillageScope(actor, input.villageId);
    requirePhcScope(actor, input.phcId);

    return this.db.withAuthorizedTransaction(actor, async (tx) => {
      const created = await this.supervisorRepo.createDoctorCampAssignment(tx, actor, input);

      await this.auditRepo.appendAuditEvent(tx, {
        actorUserId: actor.userId,
        actorRole: actingRole,
        action: "DOCTOR_CAMP_SCHEDULED",
        entityType: "DOCTOR_CAMP_ASSIGNMENT",
        entityId: created.id,
        safeMetadata: { villageId: input.villageId, scheduledDate: input.scheduledDate },
        correlationId: actor.correlationId,
      });

      return created;
    });
  }

  async transitionResponseTask(
    actor: ActorContext,
    input: TransitionResponseTaskInput
  ): Promise<ResponseTaskRecord> {
    const actingRole = requireAnyRole(
      actor,
      ["SUPERVISOR", "SYSTEM_ADMIN"],
      "response task transition"
    );

    return this.db.withAuthorizedTransaction(actor, async (tx) => {
      const updated = await this.supervisorRepo.transitionResponseTask(tx, actor, input);

      await this.auditRepo.appendAuditEvent(tx, {
        actorUserId: actor.userId,
        actorRole: actingRole,
        action: `RESPONSE_TASK_${updated.status}`,
        entityType: "RESPONSE_TASK",
        entityId: updated.id,
        reason: input.notes,
        correlationId: actor.correlationId,
      });

      return updated;
    });
  }

  async publishAdvisory(
    actor: ActorContext,
    input: PublishAdvisoryInput
  ): Promise<{ id: string; recipientCount: number }> {
    const actingRole = requireAnyRole(actor, ["SUPERVISOR", "SYSTEM_ADMIN"], "advisory broadcast");

    return this.db.withAuthorizedTransaction(actor, async (tx) => {
      const published = await this.supervisorRepo.publishAdvisory(tx, actor, input);

      await this.auditRepo.appendAuditEvent(tx, {
        actorUserId: actor.userId,
        actorRole: actingRole,
        action: "ADVISORY_PUBLISHED",
        entityType: "ADVISORY",
        entityId: published.id,
        safeMetadata: {
          priority: input.priority,
          recipientCount: published.recipientCount,
          targetCount: input.targets.length,
        },
        correlationId: actor.correlationId,
      });

      return published;
    });
  }

  async getVillageCoverageSummary(
    actor: ActorContext,
    pagination: PaginationParams
  ): Promise<PaginatedResult<VillageAggregateSummary>> {
    requireAnyRole(
      actor,
      ["SUPERVISOR", "DOCTOR", "SYSTEM_ADMIN"],
      "village coverage summary"
    );

    return this.db.withAuthorizedTransaction(actor, (tx) =>
      this.supervisorRepo.getVillageCoverageSnapshots(tx, actor.assignedVillageIds, pagination)
    );
  }
}
