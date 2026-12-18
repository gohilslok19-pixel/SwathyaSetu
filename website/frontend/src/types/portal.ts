import type {
  AssignmentStatus,
  DataSourceMode,
  ReferralStatus,
  RiskLevel,
  ScreeningRiskLevel,
  SyncStatus,
  UserRole,
} from "./domain";

export type ScreeningCategoryCode =
  | "PREGNANT"
  | "CHILD_UNDER_5"
  | "ELDERLY"
  | "CHRONIC_BP"
  | "CHRONIC_DIABETES"
  | "CHRONIC_TB"
  | "GENERAL";

export type ResponseTaskType =
  | "DOCTOR_ASSIGNMENT"
  | "MEDICAL_CAMP"
  | "ADDITIONAL_SCREENING"
  | "PHC_ESCALATION"
  | "WATER_TESTING_REQUEST"
  | "HEALTH_RESOURCE_COORDINATION"
  | "CUSTOM_TASK";

export type ResponseTaskStatus = "NEW" | "ASSIGNED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";

export type PriorityLevel = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export interface PortalVitalReading {
  type:
    | "BP_SYSTOLIC"
    | "BP_DIASTOLIC"
    | "TEMPERATURE"
    | "BLOOD_SUGAR"
    | "SPO2"
    | "RESPIRATORY_RATE"
    | "WEIGHT"
    | "HEIGHT";
  value: number;
  unit: string;
  measuredAtUtc: string;
  isRepeat: boolean;
  contextNote?: string;
}

export interface PortalVisitRecord {
  id: string;
  patientId: string;
  recordedAtUtc: string;
  originMode: "OFFLINE" | "ONLINE";
  syncStatus: SyncStatus;
  ashaWorkerName: string;
  primaryCategory: ScreeningCategoryCode;
  riskLevel: RiskLevel;
  screeningRiskLevel: ScreeningRiskLevel;
  ruleVersion: string;
  ruleIds: string[];
  riskReasons: string[];
  requiredNextAction: string;
  vitals: PortalVitalReading[];
  symptoms: string[];
  activityContext: {
    recentActivity: string;
    recentHeatExposure: string;
    restingBeforeMeasurement: boolean;
    measurementQuality: string;
    interpretationText: string;
  };
}

export interface PortalPatientSummary {
  id: string;
  fullName: string;
  ageSummary: string;
  ageYears: number;
  gender: "FEMALE" | "MALE" | "OTHER";
  householdLabel: string;
  villageId: string;
  villageName: string;
  phcName: string;
  assignedAshaName: string;
  categories: ScreeningCategoryCode[];
  pregnancyStatus: "NONE" | "PREGNANT" | "POSTPARTUM";
  gestationWeeks?: number;
  latestRiskLevel: RiskLevel;
  latestScreeningRiskLevel: ScreeningRiskLevel;
  latestReasons: string[];
  latestVitalsSummary: string;
  latestVisitAtUtc: string;
  referralStatus: ReferralStatus;
  isNewSyncAlert: boolean;
  followUpDueAtUtc: string | null;
  isSyntheticDemo: true;
}

export interface PortalDoctorAdvice {
  id: string;
  patientId: string;
  patientName: string;
  villageName: string;
  targetAshaName: string;
  adviceText: string;
  recommendRepeatScreening: boolean;
  recommendPhcAttendance: boolean;
  sendToAshaInbox: boolean;
  deliveryStatus: "QUEUED_FOR_SYNC" | "DELIVERED" | "READ_BY_ASHA";
  authorName: string;
  createdAtUtc: string;
}

export interface PortalReferralRecord {
  id: string;
  patientId: string;
  patientName: string;
  villageId: string;
  villageName: string;
  severity: ScreeningRiskLevel;
  reasons: string[];
  status: ReferralStatus;
  destinationFacility: string | null;
  notes: string | null;
  assignedDoctorName: string;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface PortalPatientDetail {
  patient: PortalPatientSummary;
  visits: PortalVisitRecord[];
  referrals: PortalReferralRecord[];
  adviceHistory: PortalDoctorAdvice[];
}

export interface OutbreakInsightCard {
  id: string;
  villageId: string;
  villageName: string;
  syndromeCategory: "FEVER_CLUSTER" | "RESPIRATORY_CLUSTER" | "DIARRHOEA_VOMITING";
  periodLabel: string;
  recentCount: number;
  baselineCount: number;
  populationDenominator: number | null;
  attackRatePer1000: number | null;
  reasonText: string;
  status: "UNREVIEWED" | "CONFIRMED_OUTBREAK" | "FALSE_ALARM";
  aiSupportLabel: "Screening insight; clinical verification required.";
  reviewedBy?: string;
  reviewedAtUtc?: string;
}

export interface DoctorOverviewData {
  dataSourceMode: DataSourceMode;
  kpis: {
    totalScreened: number;
    newHighRiskCount: number;
    criticalCount: number;
    awaitingReviewCount: number;
    referredCount: number;
    followUpDueCount: number;
  };
  recentCriticalCases: PortalPatientSummary[];
  referralCounts: Record<ReferralStatus, number>;
  villageConcerns: Array<{
    villageId: string;
    villageName: string;
    criticalCount: number;
    warningCount: number;
    topSignal: string;
  }>;
}

export interface TriageFilterParams {
  search?: string;
  category?: ScreeningCategoryCode | "ALL";
  villageId?: string;
  riskLevel?: ScreeningRiskLevel | "ALL";
  referralStatus?: ReferralStatus | "ALL";
  dateFrom?: string;
  dateTo?: string;
}

export interface PortalVillageSummary {
  id: string;
  name: string;
  phcName: string;
  assignedDoctorName: string;
  ashaCount: number;
  totalHouseholds: number;
  screenedHouseholds: number;
  totalVisits7d: number;
  greenCount: number;
  amberCount: number;
  orangeCount: number;
  redCount: number;
  status: RiskLevel;
  statusReason: string;
  lastDataAtUtc: string;
  estimatedPopulation: number;
}

export interface PortalAshaWorkerRecord {
  id: string;
  workerCode: string;
  fullName: string;
  villageId: string;
  villageName: string;
  visitsThisWeek: number;
  householdCoveragePct: number;
  highRiskFlagsCount: number;
  lastSyncAtUtc: string;
  daysSinceLastSync: number;
  pendingSyncCount: number;
  accountStatus: "ACTIVE" | "INACTIVE";
  syncWarning3PlusDays: boolean;
}

export interface PortalDoctorAssignment {
  id: string;
  assignmentKind: "VILLAGE_CAMP" | "INDIVIDUAL_EXCEPTION";
  villageId: string;
  villageName: string;
  doctorName: string;
  scheduledDate: string;
  reason: string;
  priority: PriorityLevel;
  status: AssignmentStatus;
  patientLabel?: string;
  cannotTravelJustification?: string;
  createdBy: string;
  createdAtUtc: string;
}

export interface PortalResponseTask {
  id: string;
  villageId: string;
  villageName: string;
  relatedInsightId?: string;
  taskType: ResponseTaskType;
  title: string;
  description: string;
  ownerName: string;
  priority: PriorityLevel;
  deadlineDate: string;
  status: ResponseTaskStatus;
  completionNotes?: string;
  createdAtUtc: string;
}

export interface PortalAdvisoryRecord {
  id: string;
  title: string;
  messageBody: string;
  targetVillageName: string;
  priority: PriorityLevel;
  expiresAtUtc: string;
  deliveryState: "PUBLISHED" | "QUEUED_FOR_SYNC" | "DELIVERED_TO_ASHA";
  publishedBy: string;
  publishedAtUtc: string;
}

export interface PortalAuditEvent {
  id: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAtUtc: string;
}

export interface SupervisorOverviewData {
  dataSourceMode: DataSourceMode;
  escalationThresholdHours: number;
  kpis: {
    villagesCount: number;
    visitsThisWeek: number;
    highRiskCount: number;
    activeAlertsCount: number;
    unsyncedDevicesCount: number;
    activeAshaCount: number;
    householdCoveragePct: number;
    pendingResponseTasksCount: number;
  };
  villages: PortalVillageSummary[];
  escalations: Array<{
    id: string;
    villageName: string;
    alertTitle: string;
    alertAgeHours: number;
    ownerName: string;
    escalated: boolean;
  }>;
}

export interface GlobalSearchResultItem {
  id: string;
  kind: "PATIENT" | "VILLAGE" | "REFERRAL" | "ASHA_WORKER" | "TASK";
  title: string;
  subtitle: string;
  href: string;
  badgeText?: string;
}

export interface PortalClusterAnalysisResult {
  analysisId: string;
  villageId: string;
  villageName: string;
  syndromeCategory: string;
  periodLabel: string;
  observedCountDisplay: string;
  smallCellSuppressed: boolean;
  baselineMean: number;
  zScore: number;
  anomalyRatio: number;
  attackRatePer1000: number | null;
  signalLevel: "BASELINE" | "WATCH" | "ELEVATED_ANOMALY";
  narrative: string;
  narrativeSource: string;
  aiSupportLabel: "Screening insight; clinical verification required.";
}

export interface PortalGeneratedReportResult {
  reportId: string;
  roleScope: "DOCTOR" | "SUPERVISOR";
  scopeLabel: string;
  periodStart: string;
  periodEnd: string;
  totalVisits: number;
  totalHighRisk: number;
  blockCoveragePct: number;
  smallCellSuppressed: boolean;
  executiveNarrative: string;
  narrativeSource: string;
  markdownReport: string;
  cached: boolean;
  disclaimer: string;
}
