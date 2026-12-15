/**
 * Core shared domain primitives for SwasthSetu.
 * Strictly separates Doctor clinical profiles from Supervisor operational aggregates.
 */

export type UserRole = "DOCTOR" | "SUPERVISOR";

export type RiskLevel = "NORMAL" | "WARNING" | "CRITICAL";

export type SyncStatus = "LOCAL_ONLY" | "PENDING_SYNC" | "SYNCED" | "SYNC_FAILED";

export type ReferralStatus = "NEW" | "REVIEWED" | "REFERRED" | "TREATED";

export type AssignmentStatus = "PENDING" | "ASSIGNED" | "IN_PROGRESS" | "COMPLETED";

export type DataSourceMode = "mock" | "api";

export interface RiskEvaluationSummary {
  level: RiskLevel;
  ruleVersion: string;
  reasons: string[];
  evaluatedAt: string;
}

export interface ScreeningVisitEntry {
  id: string;
  recordedAtLabel: string;
  visitTitle: string;
  riskLevel: RiskLevel;
  vitalsLine: string;
  summary: string;
  syncStatus: SyncStatus;
}

export interface ClinicalNoteEntry {
  id: string;
  authorName: string;
  dateLabel: string;
  note: string;
}

export interface ClinicalCaseRecord {
  id: string;
  patientName: string;
  ageLabel: string;
  genderLabel: string;
  villageName: string;
  householdCode: string;
  category: string;
  isPregnant: boolean;
  gestationWeeks?: number;
  isChildUnder5: boolean;
  weightTrendLabel?: string;
  riskLevel: RiskLevel;
  isNewAlert: boolean;
  riskReason: string;
  clinicalSummary: string;
  bp: string;
  spo2: string;
  tempF: string;
  rbs?: string;
  hb?: string;
  ashaName: string;
  syncedAtLabel: string;
  lastVisitLabel: string;
  nextFollowUpLabel: string;
  referralStatus: ReferralStatus;
  followUpStatusLabel: string;
  bpTrend: number[];
  spo2Trend: number[];
  tempTrend: number[];
  rbsTrend: number[];
  visits: ScreeningVisitEntry[];
  notes: ClinicalNoteEntry[];
}

export interface DoctorAdviceRecord {
  id: string;
  patientName: string;
  villageName: string;
  ashaName: string;
  category: string;
  priority: "Urgent" | "Important" | "Normal";
  message: string;
  deliveryStatus: "PENDING_SYNC" | "DELIVERED";
  expiresLabel: string;
}

export interface VillageHealthSignal {
  id: string;
  villageName: string;
  clusterTitle: string;
  signalSeverity: "ELEVATED SIGNAL" | "WATCH" | "NORMAL";
  currentCount: number;
  baselineCount: number;
  deltaLabel: string;
  reviewState: string;
  trendPoints: number[];
}

export interface AggregateSignalSummary {
  totalFeverReports: number;
  diarrheaVomitingReports: number;
  respiratoryReports: number;
  elevatedVillagesCount: number;
  elevatedVillageNames: string;
  aiSummaryText: string;
  disclaimer: string;
}

export interface DoctorOverviewData {
  kpis: {
    totalScreened: number;
    newHighRisk: number;
    criticalCases: number;
    awaitingReview: number;
    referredPatients: number;
    phcConfirmed: number;
    followUpsDue: number;
  };
  criticalQueue: ClinicalCaseRecord[];
  signals: VillageHealthSignal[];
  recentActivities: Array<{
    id: string;
    title: string;
    meta: string;
    tone: "critical" | "warning" | "normal";
  }>;
}

export interface HealthReportData {
  totalScreenings: number;
  householdsCovered: number;
  highRiskCases: number;
  referrals: number;
  followUpCompletionPct: number;
  activeVillages: number;
  weeklySeries: number[];
  categories: Array<{ label: string; pct: number; colorClass: string }>;
}

// ---------------------------------------------------------------------------
// Supervisor Operational Aggregates (privacy-scoped: no patient clinical PII)
// ---------------------------------------------------------------------------

export type VillageOperationalStatus = "Normal" | "Needs Attention" | "Critical";

export interface VillageOperationalRecord {
  id: string;
  name: string;
  phcName: string;
  assignedDoctor: string;
  ashaCount: number;
  totalHouseholds: number;
  screenedHouseholds: number;
  coveragePct: number;
  weeklyTarget: number;
  screeningsThisWeek: number;
  highRiskCount: number;
  lastSyncLabel: string;
  status: VillageOperationalStatus;
  statusNote?: string;
  categoryCoverage: Array<{ label: string; pct: number; detail: string; tone: "normal" | "warning" }>;
  villageAlerts: Array<{
    id: string;
    title: string;
    badge: string;
    description: string;
    tone: "critical" | "warning" | "neutral";
  }>;
  upcomingCamp: string;
  lastDoctorVisit: string;
}

export interface AshaWorkerOperationalRecord {
  id: string;
  workerCode: string;
  fullName: string;
  villageName: string;
  phcName: string;
  screeningsThisWeek: number;
  coveragePct: number;
  highRiskFlagged: number;
  lastSyncLabel: string;
  syncState: "Synced" | "Pending" | "Lag";
  pendingRecords: number;
  accountStatus: "Active" | "Support Needed";
  appVersion: string;
  recentBatches: Array<{ id: string; label: string; meta: string; status: string }>;
  supportNotes: Array<{ id: string; dateLabel: string; author: string; note: string }>;
}

export interface DoctorAssignmentRecord {
  id: string;
  doctorName: string;
  phcName: string;
  villageName: string;
  assignmentType: "Village Health Camp" | "Scheduled Village Visit" | "Critical Response";
  date: string;
  priority: "Critical" | "High" | "Normal";
  status: "In Progress" | "Confirmed" | "Completed";
  notes: string;
}

export interface OutbreakAlertSignal {
  id: string;
  alertCode: string;
  villageName: string;
  alertType: string;
  signalSummary: string;
  priority: "Critical" | "High" | "Medium";
  reportsCount: number;
  assignedDoctor: string;
  status: string;
}

export interface ResponseTaskItem {
  id: string;
  title: string;
  villageName: string;
  meta: string;
  dueLabel: string;
  badgeLabel: string;
  priorityTone: "critical" | "warning" | "normal";
  column: "NEW" | "ASSIGNED" | "IN_PROGRESS" | "COMPLETED";
}

export interface BlockUserRecord {
  id: string;
  userCode: string;
  fullName: string;
  role: "Supervisor" | "Doctor" | "ASHA Worker";
  phcName: string;
  assignedScope: string;
  status: "Active" | "Pending Activation";
  lastActive: string;
}

export interface BroadcastAdvisoryItem {
  id: string;
  title: string;
  targetScope: string;
  priority: "Urgent" | "Important" | "Normal";
  message: string;
  sentDate: string;
  deliveryLabel: string;
  tone: "normal" | "warning" | "neutral";
}

export interface SupervisorOverviewData {
  blockName: string;
  reportingPeriod: string;
  kpis: {
    totalVillages: number;
    activeAshas: number;
    totalAshas: number;
    screeningsThisWeek: number;
    highRiskPatients: number;
    activeResponseAlerts: number;
    villageCoveragePct: number;
  };
  villages: VillageOperationalRecord[];
  dailyActivitySeries: Array<{ day: string; count: number; pct: number; isLagDay?: boolean }>;
  recentActivity: Array<{
    id: string;
    message: string;
    meta: string;
    tone: "normal" | "critical" | "warning" | "neutral";
  }>;
  responseOverview: Array<{
    id: string;
    village: string;
    issue: string;
    priority: "Critical" | "High" | "Medium";
    owner: string;
    created: string;
    due: string;
    status: string;
    overdue?: boolean;
  }>;
}
