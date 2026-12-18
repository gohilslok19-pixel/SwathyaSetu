import {
  ClinicalWorkflowService,
  createRedisCacheFromEnv,
  DatabaseMetricsCollector,
  loadDatabaseConfig,
  OfflineSyncService,
  PgPoolManager,
  PostgresAuditRepository,
  PostgresAuthRepository,
  PostgresPatientRepository,
  PostgresReferralRepository,
  PostgresSupervisorRepository,
  PostgresSyncRepository,
  PostgresVisitRepository,
  RedisCacheService,
  SupervisorOpsService,
  type AuditRepository,
  type AuthRepository,
  type DbTransactionManager,
  type PatientRepository,
  type ReferralRepository,
  type SupervisorRepository,
  type SyncRepository,
  type VisitRepository,
} from "@swasthsetu/data-layer";
import { loadBackendConfig, type BackendEnvConfig } from "./config/env";
import {
  AuthService,
  DevDemoCredentialVerifier,
  HybridTokenRevocationStore,
  PostgresCredentialVerifier,
  type CredentialVerifier,
  type TokenRevocationStore,
} from "./modules/auth/auth.service";
import { AnalyticsBridgeService } from "./modules/analytics/analyticsBridge.service";
import { RuleRegistryService } from "./modules/rules/rules.service";

export interface BackendContainer {
  config: BackendEnvConfig;
  db: DbTransactionManager;
  cache: RedisCacheService;
  metrics: DatabaseMetricsCollector;
  authRepo: AuthRepository;
  patientRepo: PatientRepository;
  visitRepo: VisitRepository;
  referralRepo: ReferralRepository;
  supervisorRepo: SupervisorRepository;
  syncRepo: SyncRepository;
  auditRepo: AuditRepository;
  revocationStore: TokenRevocationStore;
  authService: AuthService;
  clinicalService: ClinicalWorkflowService;
  supervisorService: SupervisorOpsService;
  syncService: OfflineSyncService;
  ruleRegistry: RuleRegistryService;
  analyticsBridge: AnalyticsBridgeService;
}

export interface ContainerOverrides {
  config?: BackendEnvConfig;
  db?: DbTransactionManager;
  cache?: RedisCacheService;
  credentialVerifier?: CredentialVerifier;
}

/**
 * Assembles the modular monolith backend dependencies cleanly.
 * Accepts overrides for isolated HTTP integration testing without a live database.
 */
export function createBackendContainer(overrides: ContainerOverrides = {}): BackendContainer {
  const config = overrides.config ?? loadBackendConfig();
  const db = overrides.db ?? new PgPoolManager(loadDatabaseConfig());
  const cache = overrides.cache ?? createRedisCacheFromEnv();
  const metrics = new DatabaseMetricsCollector();

  const authRepo = new PostgresAuthRepository();
  const patientRepo = new PostgresPatientRepository();
  const visitRepo = new PostgresVisitRepository();
  const referralRepo = new PostgresReferralRepository();
  const supervisorRepo = new PostgresSupervisorRepository();
  const syncRepo = new PostgresSyncRepository();
  const auditRepo = new PostgresAuditRepository();

  const revocationStore = new HybridTokenRevocationStore(cache);
  const credentialVerifier =
    overrides.credentialVerifier ??
    (config.enableDevDemoAuth
      ? new DevDemoCredentialVerifier()
      : new PostgresCredentialVerifier(db, authRepo));

  const authService = new AuthService(
    config,
    db,
    authRepo,
    credentialVerifier,
    revocationStore,
    metrics
  );

  const clinicalService = new ClinicalWorkflowService(db, referralRepo, auditRepo, patientRepo);
  const supervisorService = new SupervisorOpsService(db, supervisorRepo, auditRepo);
  const syncService = new OfflineSyncService(
    db,
    syncRepo,
    patientRepo,
    visitRepo,
    auditRepo
  );
  const ruleRegistry = new RuleRegistryService(db, auditRepo);
  const analyticsBridge = new AnalyticsBridgeService(
    db,
    cache,
    auditRepo,
    config.aiServiceUrl
  );

  return {
    config,
    db,
    cache,
    metrics,
    authRepo,
    patientRepo,
    visitRepo,
    referralRepo,
    supervisorRepo,
    syncRepo,
    auditRepo,
    revocationStore,
    authService,
    clinicalService,
    supervisorService,
    syncService,
    ruleRegistry,
    analyticsBridge,
  };
}
