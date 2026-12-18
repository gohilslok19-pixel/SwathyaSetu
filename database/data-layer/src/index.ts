export { loadDatabaseConfig, type AppEnvironment, type DatabaseConfig } from "./config/databaseConfig";
export {
  AppError,
  AuthenticationError,
  AuthorizationError,
  ConfigurationError,
  ConflictError,
  DatabaseUnavailableError,
  NotFoundError,
  ValidationError,
  mapPgErrorToAppError,
  type AppErrorCode,
} from "./errors/databaseErrors";
export type {
  AccountStatus,
  ActorContext,
  ApiErrorEnvelope,
  ApiSuccessEnvelope,
  AssignmentStatus,
  PaginatedResult,
  PaginationParams,
  PriorityLevel,
  RecordStatus,
  ReferralStatus,
  ResponseTaskStatus,
  ResponseTaskType,
  RiskLevel,
  SyncItemStatus,
  UserRole,
} from "./contracts/common";
export type * from "./contracts/apiContracts";
export {
  assertIsoUtcTimestamp,
  assertNonEmptyString,
  assertUuid,
  isValidUuid,
  normalizePagination,
} from "./validation/commonValidators";
export {
  validateCreateHouseholdInput,
  validateCreateHouseholdMemberInput,
  validateDoctorAdviceInput,
  validateDoctorVillageAssignmentInput,
  validateIndividualDoctorVisitRequestInput,
  validateRecordHealthVisitInput,
  validateReferralTransition,
  validateResponseTaskInput,
  validateSyncBatchSubmitInput,
} from "./validation/domainValidators";
export type {
  DatabaseHealthReport,
  DbClient,
  DbTransaction,
  DbTransactionManager,
  QueryResult,
  QueryResultRow,
} from "./connection/dbClient";
export { PgPoolManager } from "./connection/poolManager";
export type {
  AuditRepository,
  AuthRepository,
  PatientRepository,
  ReferralRepository,
  SupervisorRepository,
  SyncRepository,
  VisitRepository,
} from "./repositories/interfaces";
export { PostgresAuditRepository } from "./repositories/auditRepository";
export { PostgresAuthRepository } from "./repositories/authRepository";
export { PostgresPatientRepository } from "./repositories/patientRepository";
export { PostgresReferralRepository } from "./repositories/referralRepository";
export { PostgresSupervisorRepository } from "./repositories/supervisorRepository";
export { PostgresSyncRepository } from "./repositories/syncRepository";
export { PostgresVisitRepository } from "./repositories/visitRepository";
export { requireAnyRole, requirePhcScope, requireVillageScope } from "./services/authorizationGuard";
export { ClinicalWorkflowService } from "./services/clinicalWorkflowService";
export { OfflineSyncService } from "./services/offlineSyncService";
export { SupervisorOpsService } from "./services/supervisorOpsService";
export {
  CacheKeys,
  DefaultCacheTtlSeconds,
  RedisCacheService,
  type CacheHealthReport,
  type CacheServiceOptions,
  type RateLimitResult,
  type RedisDriverLike,
} from "./cache/redisCacheService";
export {
  RespRedisDriver,
  createRedisCacheFromEnv,
  type RespRedisDriverOptions,
} from "./cache/respRedisDriver";
export {
  BackgroundJobService,
  computeExponentialBackoffMs,
  type ClaimedReportJob,
  type JobStatus,
  type ReportJobInput,
} from "./jobs/backgroundJobRunner";
export {
  DatabaseMetricsCollector,
  type DatabaseMetricsSnapshot,
  type ReadinessReport,
} from "./observability/metricsCollector";
