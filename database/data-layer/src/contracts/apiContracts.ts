import type {
  AssignmentStatus,
  EvaluationSource,
  PaginationParams,
  PriorityLevel,
  ReferralStatus,
  ResponseTaskStatus,
  ResponseTaskType,
  RiskLevel,
  SyncItemStatus,
  UserRole,
} from "./common";

/**
 * Versioned /api/v1/ typed DTO contracts prepared for backend integration.
 */

export type MeasurementType =
  | "BP_SYSTOLIC"
  | "BP_DIASTOLIC"
  | "TEMPERATURE"
  | "BLOOD_SUGAR"
  | "SPO2"
  | "WEIGHT"
  | "HEIGHT"
  | "PULSE_RATE"
  | "RESPIRATORY_RATE"
  | "MUAC";

export type MeasurementUnit =
  | "mmHg"
  | "degC"
  | "degF"
  | "mg/dL"
  | "mmol/L"
  | "percent"
  | "kg"
  | "bpm"
  | "breaths/min"
  | "cm";

export interface AuthenticatedUserProfile {
  id: string;
  username: string;
  email: string | null;
  fullName: string;
  status: string;
  roles: UserRole[];
  phcIds: string[];
  villageIds: string[];
  organizationId?: string;
}

export interface CreateHouseholdInput {
  villageId: string;
  clientGeneratedUuid?: string;
  householdLabel: string;
  headOfHouseholdName: string;
  minimalAddress?: string;
}

export interface HouseholdRecord {
  id: string;
  villageId: string;
  clientGeneratedUuid: string | null;
  householdLabel: string;
  headOfHouseholdName: string;
  minimalAddress: string | null;
  recordStatus: string;
  createdBy: string;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface CreateHouseholdMemberInput {
  householdId: string;
  villageId: string;
  clientGeneratedUuid?: string;
  fullName: string;
  dateOfBirth?: string;
  approxAgeYears?: number;
  gender: "FEMALE" | "MALE" | "OTHER" | "UNDISCLOSED";
  relationToHead?: string;
  minimalContactPhone?: string;
  categoryCodes?: Array<
    | "PREGNANT"
    | "CHILD_UNDER_5"
    | "ELDERLY"
    | "CHRONIC_BP"
    | "CHRONIC_DIABETES"
    | "CHRONIC_TB"
    | "GENERAL"
  >;
}

export interface HouseholdMemberRecord {
  id: string;
  householdId: string;
  villageId: string;
  clientGeneratedUuid: string | null;
  fullName: string;
  dateOfBirth: string | null;
  approxAgeYears: number | null;
  gender: string;
  relationToHead: string | null;
  recordStatus: string;
  duplicateOfMemberId: string | null;
  version: number;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface RecordPatientConsentInput {
  patientId: string;
  consentScope: "SCREENING_RECORDING" | "CARE_COORDINATION" | "DEIDENTIFIED_AGGREGATE_ANALYTICS";
  consentStatus: "GRANTED" | "WITHDRAWN" | "PENDING";
  capturedAtUtc: string;
  policyVersion: string;
}

export interface VitalInput {
  measurementType: MeasurementType;
  numericValue: number;
  unit: MeasurementUnit;
  measuredAtUtc: string;
  source: "DEVICE_MANUAL" | "DEVICE_BLUETOOTH" | "SERVER_VERIFIED";
  isRepeatMeasurement?: boolean;
  supersedesVitalId?: string;
  measurementContext?: Record<string, unknown>;
}

export interface VisitActivityContextInput {
  recentActivity:
    | "RESTING"
    | "WALKING"
    | "FAST_WALKING"
    | "FARM_WORK"
    | "HEAVY_LIFTING"
    | "EXERCISE"
    | "OTHER";
  recentHeatExposure: "NONE" | "MILD" | "PROLONGED" | "EXTREME";
  minutesSinceActivity: number | null;
  restingBeforeMeasurement: boolean;
  symptomsDuringActivity: string[];
  measurementQuality: "GOOD" | "QUESTIONABLE" | "POOR" | "UNABLE_TO_MEASURE";
  repeatMeasurementAvailable: boolean;
  repeatMeasurementTime: string | null;
}

export interface SymptomInput {
  symptomCode: string;
  symptomLabel: string;
  severity?: "MILD" | "MODERATE" | "SEVERE" | "DANGER_SIGN";
  durationDays?: number;
}

export interface RecordHealthVisitInput {
  clientEventUuid: string;
  patientId: string;
  householdId: string;
  villageId: string;
  primaryCategoryCode: string;
  recordedAtUtc: string;
  originMode: "OFFLINE" | "ONLINE";
  syncBatchId?: string;
  supersedesVisitId?: string;
  vitals: VitalInput[];
  symptoms: SymptomInput[];
  activityContext?: VisitActivityContextInput;
  fieldNoteText?: string;
  evaluation: {
    ruleSetId: string;
    ruleVersion: string;
    riskCategory: RiskLevel;
    screeningRiskLevel?: "GREEN" | "AMBER" | "ORANGE" | "RED";
    ageGroup?: string;
    ageEstimated?: boolean;
    pregnancyOverlayApplied?: boolean;
    activityAffectedInterpretation?: boolean;
    requiresClinicianInterpretation?: boolean;
    explanationPayload?: Record<string, unknown>;
    evaluationSource: EvaluationSource;
    evaluatedAtUtc: string;
    reasons: Array<{
      reasonCode: string;
      reasonText: string;
      measurementType?: MeasurementType;
      recordedValueText?: string;
      unit?: MeasurementUnit;
    }>;
  };
}

export interface HealthVisitSummary {
  id: string;
  clientEventUuid: string;
  patientId: string;
  villageId: string;
  ashaWorkerId: string;
  primaryCategoryCode: string;
  recordedAtUtc: string;
  serverReceivedAtUtc: string;
  originMode: "OFFLINE" | "ONLINE";
  recordStatus: string;
  supersedesVisitId: string | null;
}

export interface TriageQueueFilter extends PaginationParams {
  phcId: string;
  status?: ReferralStatus;
  severity?: RiskLevel;
  villageId?: string;
}

export interface ReferralRecord {
  id: string;
  patientId: string;
  visitId: string;
  villageId: string;
  assignedPhcId: string;
  assignedDoctorId: string | null;
  severity: RiskLevel;
  referralReasons: string[];
  destinationFacility: string | null;
  status: ReferralStatus;
  version: number;
  reviewedAtUtc: string | null;
  referredAtUtc: string | null;
  treatedAtUtc: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface TransitionReferralInput {
  referralId: string;
  expectedVersion: number;
  nextStatus: ReferralStatus;
  destinationFacility?: string;
  reason?: string;
}

export interface CreateDoctorNoteInput {
  patientId: string;
  visitId?: string;
  referralId?: string;
  noteCategory: "CLINICAL_REVIEW" | "REFERRAL_NOTE" | "FOLLOW_UP_PLAN";
  noteText: string;
}

export interface CreateDoctorAdviceInput {
  patientId: string;
  referralId?: string;
  targetAshaUserId: string;
  adviceText: string;
  recommendRepeatScreening: boolean;
  recommendPhcAttendance: boolean;
  sendToAshaInbox: boolean;
}

export interface ScheduleFollowUpInput {
  patientId: string;
  visitId: string;
  referralId?: string;
  assignedAshaId: string;
  dueAtUtc: string;
}

export interface CreateDoctorVillageAssignmentInput {
  villageId: string;
  phcId: string;
  doctorUserId: string;
  scheduledStartAtUtc: string;
  scheduledEndAtUtc?: string;
  assignmentReason: string;
  priority: PriorityLevel;
}

export interface CreateDoctorCampAssignmentInput {
  villageId: string;
  phcId: string;
  doctorUserId: string;
  campTitle: string;
  campLocationLabel: string;
  scheduledDate: string;
}

export interface CreateIndividualDoctorVisitRequestInput {
  patientId: string;
  villageId: string;
  referralId?: string;
  assignedDoctorId?: string;
  reasonForException: string;
  cannotTravelJustification: string;
  urgency: PriorityLevel;
  scheduledVisitAtUtc?: string;
}

export interface VillageAssignmentRecord {
  id: string;
  villageId: string;
  phcId: string;
  doctorUserId: string;
  status: AssignmentStatus;
  priority: PriorityLevel;
  scheduledStartAtUtc: string;
  createdAtUtc: string;
}

export interface CreateResponseTaskInput {
  villageId: string;
  outbreakAnalysisId?: string;
  relatedReferralId?: string;
  taskType: ResponseTaskType;
  title: string;
  description: string;
  ownerUserId?: string;
  priority: PriorityLevel;
  dueAtUtc?: string;
}

export interface TransitionResponseTaskInput {
  taskId: string;
  nextStatus: ResponseTaskStatus;
  notes?: string;
}

export interface ResponseTaskRecord {
  id: string;
  villageId: string;
  taskType: ResponseTaskType;
  title: string;
  status: ResponseTaskStatus;
  priority: PriorityLevel;
  dueAtUtc: string | null;
  createdAtUtc: string;
}

export interface PublishAdvisoryInput {
  title: string;
  messageBody: string;
  priority: PriorityLevel;
  expiresAtUtc?: string;
  targets: Array<{
    targetType: "ORGANIZATION" | "PHC" | "VILLAGE" | "USER";
    targetEntityId: string;
  }>;
  recipientUserIds: string[];
}

export interface VillageAggregateSummary {
  villageId: string;
  snapshotDate: string;
  totalHouseholds: number;
  screenedHouseholds: number;
  totalVisits: number;
  normalCount: number;
  warningCount: number;
  criticalCount: number;
  pregnantScreened: number;
  childrenScreened: number;
  elderlyScreened: number;
}

export interface SyncBatchItemInput {
  clientEventUuid: string;
  entityType: "HOUSEHOLD" | "HOUSEHOLD_MEMBER" | "HEALTH_VISIT" | "REFERRAL" | "FOLLOW_UP";
  payload: Record<string, unknown>;
}

export interface SyncBatchSubmitInput {
  clientBatchUuid: string;
  deviceUuid: string;
  clientAppVersion: string;
  batchCreatedAtUtc: string;
  items: SyncBatchItemInput[];
}

export interface SyncBatchItemAck {
  clientEventUuid: string;
  entityType: string;
  status: SyncItemStatus;
  targetEntityId?: string;
  errorCategory?: string;
  errorCode?: string;
  errorMessageSafe?: string;
  retryable: boolean;
}

export interface SyncBatchResult {
  batchId: string;
  clientBatchUuid: string;
  status: "COMPLETED" | "PARTIAL_SUCCESS" | "FAILED";
  itemCount: number;
  acceptedCount: number;
  rejectedCount: number;
  acks: SyncBatchItemAck[];
}

export interface AuditEventInput {
  actorUserId: string | null;
  actorRole: string;
  action: string;
  entityType: string;
  entityId?: string;
  reason?: string;
  safeMetadata?: Record<string, unknown>;
  correlationId: string;
}
