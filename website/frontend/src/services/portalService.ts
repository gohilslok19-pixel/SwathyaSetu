import type { DataSourceMode, ReferralStatus, UserRole } from "@/types/domain";
import type {
  DoctorOverviewData,
  GlobalSearchResultItem,
  OutbreakInsightCard,
  PortalAdvisoryRecord,
  PortalAshaWorkerRecord,
  PortalAuditEvent,
  PortalClusterAnalysisResult,
  PortalDoctorAdvice,
  PortalDoctorAssignment,
  PortalGeneratedReportResult,
  PortalPatientDetail,
  PortalPatientSummary,
  PortalReferralRecord,
  PortalResponseTask,
  PortalVillageSummary,
  PriorityLevel,
  ResponseTaskStatus,
  ResponseTaskType,
  SupervisorOverviewData,
  TriageFilterParams,
} from "@/types/portal";

export interface TransitionReferralPayload {
  referralId: string;
  nextStatus: ReferralStatus;
  destinationFacility?: string;
  notes?: string;
  actorName: string;
}

export interface SendDoctorAdvicePayload {
  patientId: string;
  adviceText: string;
  recommendRepeatScreening: boolean;
  recommendPhcAttendance: boolean;
  sendToAshaInbox: boolean;
  actorName: string;
}

export interface CreateDoctorAssignmentPayload {
  assignmentKind: "VILLAGE_CAMP" | "INDIVIDUAL_EXCEPTION";
  villageId: string;
  doctorName: string;
  scheduledDate: string;
  reason: string;
  priority: PriorityLevel;
  patientLabel?: string;
  cannotTravelJustification?: string;
  actorName: string;
}

export interface CreateResponseTaskPayload {
  villageId: string;
  taskType: ResponseTaskType;
  title: string;
  description: string;
  ownerName: string;
  priority: PriorityLevel;
  deadlineDate: string;
  actorName: string;
}

export interface PublishAdvisoryPayload {
  title: string;
  messageBody: string;
  targetVillageName: string;
  priority: PriorityLevel;
  expiresAtUtc: string;
  actorName: string;
}

export interface CreateAshaWorkerPayload {
  fullName: string;
  workerCode: string;
  villageId: string;
  actorName: string;
}

export interface PortalService {
  readonly mode: DataSourceMode;
  clearCache?(): void;
  // Doctor endpoints
  getDoctorOverview(): Promise<DoctorOverviewData>;
  listTriageQueue(filter?: TriageFilterParams): Promise<PortalPatientSummary[]>;
  getPatientDetail(patientId: string): Promise<PortalPatientDetail | null>;
  listReferrals(): Promise<PortalReferralRecord[]>;
  transitionReferralStatus(payload: TransitionReferralPayload): Promise<PortalReferralRecord>;
  listDoctorAdvice(): Promise<PortalDoctorAdvice[]>;
  sendDoctorAdvice(payload: SendDoctorAdvicePayload): Promise<PortalDoctorAdvice>;
  getMaternalChildWatchlist(): Promise<PortalPatientSummary[]>;
  listOutbreakInsights(): Promise<OutbreakInsightCard[]>;
  reviewOutbreakInsight(params: {
    insightId: string;
    decision: "CONFIRMED_OUTBREAK" | "FALSE_ALARM";
    actorName: string;
  }): Promise<OutbreakInsightCard>;

  // Supervisor endpoints
  getSupervisorOverview(): Promise<SupervisorOverviewData>;
  listVillages(): Promise<PortalVillageSummary[]>;
  getVillageDetail(villageId: string): Promise<{
    village: PortalVillageSummary;
    ashaWorkers: PortalAshaWorkerRecord[];
    assignments: PortalDoctorAssignment[];
    tasks: PortalResponseTask[];
  } | null>;
  listAshaWorkers(): Promise<PortalAshaWorkerRecord[]>;
  createAshaWorker(payload: CreateAshaWorkerPayload): Promise<PortalAshaWorkerRecord>;
  toggleAshaWorkerStatus(workerId: string, actorName: string): Promise<PortalAshaWorkerRecord>;
  listDoctorAssignments(): Promise<PortalDoctorAssignment[]>;
  createDoctorAssignment(payload: CreateDoctorAssignmentPayload): Promise<PortalDoctorAssignment>;
  listResponseTasks(): Promise<PortalResponseTask[]>;
  createResponseTask(payload: CreateResponseTaskPayload): Promise<PortalResponseTask>;
  transitionResponseTask(params: {
    taskId: string;
    nextStatus: ResponseTaskStatus;
    completionNotes?: string;
    actorName: string;
  }): Promise<PortalResponseTask>;
  updateEscalationThresholdHours(hours: number, actorName: string): Promise<number>;
  listAdvisories(): Promise<PortalAdvisoryRecord[]>;
  publishAdvisory(payload: PublishAdvisoryPayload): Promise<PortalAdvisoryRecord>;

  // Shared audit, scoped search & privacy-gated AI analyzer / report maker
  listAuditEvents(role: UserRole): Promise<PortalAuditEvent[]>;
  globalSearch(role: UserRole, query: string): Promise<GlobalSearchResultItem[]>;
  runAiClusterAnalysis(params: {
    villageId: string;
    syndromeCategory:
      | "FEVER_CLUSTER"
      | "RESPIRATORY_CLUSTER"
      | "DIARRHOEA_VOMITING"
      | "HEAT_ILLNESS_CLUSTER";
    actorName: string;
  }): Promise<PortalClusterAnalysisResult>;
  generateAggregateReport(roleScope: UserRole): Promise<PortalGeneratedReportResult>;
}
