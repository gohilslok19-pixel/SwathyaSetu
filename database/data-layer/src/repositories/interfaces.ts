import type { DbTransaction } from "../connection/dbClient";
import type {
  AuditEventInput,
  AuthenticatedUserProfile,
  CreateDoctorAdviceInput,
  CreateDoctorCampAssignmentInput,
  CreateDoctorNoteInput,
  CreateDoctorVillageAssignmentInput,
  CreateHouseholdInput,
  CreateHouseholdMemberInput,
  CreateIndividualDoctorVisitRequestInput,
  CreateResponseTaskInput,
  HealthVisitSummary,
  HouseholdMemberRecord,
  HouseholdRecord,
  PublishAdvisoryInput,
  RecordHealthVisitInput,
  RecordPatientConsentInput,
  ReferralRecord,
  ResponseTaskRecord,
  ScheduleFollowUpInput,
  SyncBatchItemAck,
  SyncBatchSubmitInput,
  TransitionReferralInput,
  TransitionResponseTaskInput,
  TriageQueueFilter,
  VillageAggregateSummary,
  VillageAssignmentRecord,
} from "../contracts/apiContracts";
import type { ActorContext, PaginatedResult, PaginationParams } from "../contracts/common";

export interface AuthRepository {
  findActiveUserProfileByIdentifier(
    tx: DbTransaction,
    identifier: string
  ): Promise<AuthenticatedUserProfile | null>;
  recordLoginEvent(
    tx: DbTransaction,
    params: {
      userId: string | null;
      outcome: "SUCCESS" | "FAILED_CREDENTIALS" | "LOCKED" | "LOGOUT";
      clientSurface: "WEB" | "ANDROID" | "API";
      failureReasonCode?: string;
      correlationId: string;
    }
  ): Promise<void>;
}

export interface PatientRepository {
  createHousehold(
    tx: DbTransaction,
    actor: ActorContext,
    input: CreateHouseholdInput
  ): Promise<HouseholdRecord>;
  createHouseholdMember(
    tx: DbTransaction,
    actor: ActorContext,
    input: CreateHouseholdMemberInput
  ): Promise<HouseholdMemberRecord>;
  getMemberById(tx: DbTransaction, memberId: string): Promise<HouseholdMemberRecord | null>;
  flagPossibleDuplicateMember(
    tx: DbTransaction,
    memberId: string,
    duplicateOfMemberId: string
  ): Promise<void>;
  recordConsent(
    tx: DbTransaction,
    actor: ActorContext,
    input: RecordPatientConsentInput
  ): Promise<{ id: string }>;
  recordPatientAccessEvent(
    tx: DbTransaction,
    actor: ActorContext,
    patientId: string,
    accessPurpose: string,
    workflowContext: string
  ): Promise<void>;
  listMembersByVillage(
    tx: DbTransaction,
    villageId: string,
    pagination: PaginationParams
  ): Promise<PaginatedResult<HouseholdMemberRecord>>;
}

export interface VisitRepository {
  recordVisitWithEvaluation(
    tx: DbTransaction,
    actor: ActorContext,
    input: RecordHealthVisitInput
  ): Promise<{ created: boolean; visit: HealthVisitSummary }>;
  listVisitsByPatient(
    tx: DbTransaction,
    patientId: string,
    pagination: PaginationParams
  ): Promise<PaginatedResult<HealthVisitSummary>>;
}

export interface ReferralRepository {
  listTriageQueue(
    tx: DbTransaction,
    filter: TriageQueueFilter
  ): Promise<PaginatedResult<ReferralRecord>>;
  transitionStatus(
    tx: DbTransaction,
    actor: ActorContext,
    input: TransitionReferralInput
  ): Promise<ReferralRecord>;
  createDoctorNote(
    tx: DbTransaction,
    actor: ActorContext,
    input: CreateDoctorNoteInput
  ): Promise<{ id: string }>;
  createDoctorAdvice(
    tx: DbTransaction,
    actor: ActorContext,
    input: CreateDoctorAdviceInput
  ): Promise<{ id: string }>;
  scheduleFollowUp(
    tx: DbTransaction,
    actor: ActorContext,
    input: ScheduleFollowUpInput
  ): Promise<{ id: string }>;
}

export interface SupervisorRepository {
  createDoctorVillageAssignment(
    tx: DbTransaction,
    actor: ActorContext,
    input: CreateDoctorVillageAssignmentInput
  ): Promise<VillageAssignmentRecord>;
  createDoctorCampAssignment(
    tx: DbTransaction,
    actor: ActorContext,
    input: CreateDoctorCampAssignmentInput
  ): Promise<{ id: string }>;
  createIndividualDoctorVisitRequest(
    tx: DbTransaction,
    actor: ActorContext,
    input: CreateIndividualDoctorVisitRequestInput
  ): Promise<{ id: string }>;
  createResponseTask(
    tx: DbTransaction,
    actor: ActorContext,
    input: CreateResponseTaskInput
  ): Promise<ResponseTaskRecord>;
  transitionResponseTask(
    tx: DbTransaction,
    actor: ActorContext,
    input: TransitionResponseTaskInput
  ): Promise<ResponseTaskRecord>;
  publishAdvisory(
    tx: DbTransaction,
    actor: ActorContext,
    input: PublishAdvisoryInput
  ): Promise<{ id: string; recipientCount: number }>;
  getVillageCoverageSnapshots(
    tx: DbTransaction,
    villageIds: readonly string[],
    pagination: PaginationParams
  ): Promise<PaginatedResult<VillageAggregateSummary>>;
}

export interface SyncRepository {
  verifyActiveDevice(
    tx: DbTransaction,
    deviceUuid: string,
    userId: string
  ): Promise<{ deviceId: string } | null>;
  findBatchByClientUuid(
    tx: DbTransaction,
    clientBatchUuid: string
  ): Promise<{ id: string; status: string; itemCount: number; acceptedCount: number; rejectedCount: number } | null>;
  createSyncBatch(
    tx: DbTransaction,
    actor: ActorContext,
    deviceId: string,
    input: SyncBatchSubmitInput
  ): Promise<{ batchId: string }>;
  recordSyncItemResult(
    tx: DbTransaction,
    batchId: string,
    userId: string,
    ack: SyncBatchItemAck
  ): Promise<void>;
  finalizeSyncBatch(
    tx: DbTransaction,
    batchId: string,
    status: "COMPLETED" | "PARTIAL_SUCCESS" | "FAILED",
    acceptedCount: number,
    rejectedCount: number
  ): Promise<void>;
  recordSyncErrorEvent(
    tx: DbTransaction,
    params: {
      batchId: string;
      userId: string;
      errorCategory: string;
      errorCode: string;
      safeMessage: string;
      correlationId: string;
    }
  ): Promise<void>;
}

export interface AuditRepository {
  appendAuditEvent(tx: DbTransaction, event: AuditEventInput): Promise<void>;
  appendAccessDeniedEvent(
    tx: DbTransaction,
    params: {
      actorUserId: string | null;
      actorRole: string | null;
      attemptedResource: string;
      attemptedAction: string;
      denialReason: string;
      correlationId: string;
    }
  ): Promise<void>;
}
