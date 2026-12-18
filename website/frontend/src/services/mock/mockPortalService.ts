import type { ReferralStatus, UserRole } from "@/types/domain";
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
  ResponseTaskStatus,
  SupervisorOverviewData,
  TriageFilterParams,
} from "@/types/portal";
import type {
  CreateAshaWorkerPayload,
  CreateDoctorAssignmentPayload,
  CreateResponseTaskPayload,
  PortalService,
  PublishAdvisoryPayload,
  SendDoctorAdvicePayload,
  TransitionReferralPayload,
} from "../portalService";
import {
  DEMO_ADVISORIES,
  DEMO_ASHA_WORKERS,
  DEMO_ASSIGNMENTS,
  DEMO_AUDIT_EVENTS,
  DEMO_DOCTOR_ADVICE,
  DEMO_OUTBREAK_INSIGHTS,
  DEMO_PATIENTS,
  DEMO_REFERRALS,
  DEMO_RESPONSE_TASKS,
  DEMO_VILLAGES,
  DEMO_VISITS_BY_PATIENT,
} from "./portalFixtures";

const RISK_ORDER: Record<"RED" | "ORANGE" | "AMBER" | "GREEN", number> = {
  RED: 4,
  ORANGE: 3,
  AMBER: 2,
  GREEN: 1,
};

const VALID_REFERRAL_TRANSITIONS: Record<ReferralStatus, ReferralStatus[]> = {
  NEW: ["REVIEWED", "REFERRED"],
  REVIEWED: ["REFERRED", "TREATED"],
  REFERRED: ["TREATED"],
  TREATED: [],
};

export class MockPortalService implements PortalService {
  readonly mode = "mock" as const;

  private villages: PortalVillageSummary[] = structuredClone(DEMO_VILLAGES);
  private patients: PortalPatientSummary[] = structuredClone(DEMO_PATIENTS);
  private referrals: PortalReferralRecord[] = structuredClone(DEMO_REFERRALS);
  private adviceList: PortalDoctorAdvice[] = structuredClone(DEMO_DOCTOR_ADVICE);
  private insights: OutbreakInsightCard[] = structuredClone(DEMO_OUTBREAK_INSIGHTS);
  private ashaWorkers: PortalAshaWorkerRecord[] = structuredClone(DEMO_ASHA_WORKERS);
  private assignments: PortalDoctorAssignment[] = structuredClone(DEMO_ASSIGNMENTS);
  private tasks: PortalResponseTask[] = structuredClone(DEMO_RESPONSE_TASKS);
  private advisories: PortalAdvisoryRecord[] = structuredClone(DEMO_ADVISORIES);
  private auditEvents: PortalAuditEvent[] = structuredClone(DEMO_AUDIT_EVENTS);
  private escalationThresholdHours = 24;

  private addAudit(
    actorName: string,
    actorRole: UserRole,
    action: string,
    entityType: string,
    entityId: string,
    summary: string
  ): void {
    this.auditEvents.unshift({
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      actorName,
      actorRole,
      action,
      entityType,
      entityId,
      summary,
      createdAtUtc: new Date().toISOString(),
    });
  }

  async getDoctorOverview(): Promise<DoctorOverviewData> {
    const referralCounts: Record<ReferralStatus, number> = {
      NEW: 0,
      REVIEWED: 0,
      REFERRED: 0,
      TREATED: 0,
    };
    for (const ref of this.referrals) {
      referralCounts[ref.status] += 1;
    }

    const sortedCritical = [...this.patients]
      .filter((p) => p.latestScreeningRiskLevel === "RED" || p.latestScreeningRiskLevel === "ORANGE")
      .sort((a, b) => RISK_ORDER[b.latestScreeningRiskLevel] - RISK_ORDER[a.latestScreeningRiskLevel]);

    return {
      dataSourceMode: "mock",
      kpis: {
        totalScreened: this.villages.reduce((acc, v) => acc + v.totalVisits7d, 0),
        newHighRiskCount: this.patients.filter((p) => p.isNewSyncAlert).length,
        criticalCount: this.patients.filter((p) => p.latestScreeningRiskLevel === "RED").length,
        awaitingReviewCount: referralCounts.NEW,
        referredCount: referralCounts.REFERRED,
        followUpDueCount: this.patients.filter((p) => p.followUpDueAtUtc !== null).length,
      },
      recentCriticalCases: sortedCritical.slice(0, 4),
      referralCounts,
      villageConcerns: this.villages.map((v) => ({
        villageId: v.id,
        villageName: v.name,
        criticalCount: v.redCount,
        warningCount: v.amberCount + v.orangeCount,
        topSignal: v.statusReason,
      })),
    };
  }

  async listTriageQueue(filter: TriageFilterParams = {}): Promise<PortalPatientSummary[]> {
    const q = filter.search?.trim().toLowerCase() ?? "";
    const filtered = this.patients.filter((p) => {
      if (q) {
        const hay = `${p.fullName} ${p.villageName} ${p.householdLabel} ${p.latestReasons.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filter.category && filter.category !== "ALL" && !p.categories.includes(filter.category)) {
        return false;
      }
      if (filter.villageId && filter.villageId !== "ALL" && p.villageId !== filter.villageId) {
        return false;
      }
      if (
        filter.riskLevel &&
        filter.riskLevel !== "ALL" &&
        p.latestScreeningRiskLevel !== filter.riskLevel
      ) {
        return false;
      }
      if (
        filter.referralStatus &&
        filter.referralStatus !== "ALL" &&
        p.referralStatus !== filter.referralStatus
      ) {
        return false;
      }
      if (filter.dateFrom && p.latestVisitAtUtc.slice(0, 10) < filter.dateFrom) {
        return false;
      }
      if (filter.dateTo && p.latestVisitAtUtc.slice(0, 10) > filter.dateTo) {
        return false;
      }
      return true;
    });

    return filtered.sort((a, b) => {
      const rankDiff =
        RISK_ORDER[b.latestScreeningRiskLevel] - RISK_ORDER[a.latestScreeningRiskLevel];
      if (rankDiff !== 0) return rankDiff;
      return Date.parse(b.latestVisitAtUtc) - Date.parse(a.latestVisitAtUtc);
    });
  }

  async getPatientDetail(patientId: string): Promise<PortalPatientDetail | null> {
    const patient = this.patients.find((p) => p.id === patientId);
    if (!patient) return null;
    const visits = DEMO_VISITS_BY_PATIENT[patientId] ?? [
      {
        id: `vis-fallback-${patientId}`,
        patientId,
        recordedAtUtc: patient.latestVisitAtUtc,
        originMode: "OFFLINE",
        syncStatus: "SYNCED",
        ashaWorkerName: patient.assignedAshaName,
        primaryCategory: patient.categories[0] ?? "GENERAL",
        riskLevel: patient.latestRiskLevel,
        screeningRiskLevel: patient.latestScreeningRiskLevel,
        ruleVersion: "ref-v1.0.0-draft",
        ruleIds: ["SCREENING_SUMMARY"],
        riskReasons: patient.latestReasons,
        requiredNextAction: "Follow approved clinical triage pathway.",
        vitals: [],
        symptoms: [],
        activityContext: {
          recentActivity: "RESTING",
          recentHeatExposure: "NONE",
          restingBeforeMeasurement: true,
          measurementQuality: "GOOD",
          interpretationText: "Recorded under standard resting screening protocol.",
        },
      },
    ];
    return {
      patient,
      visits,
      referrals: this.referrals.filter((r) => r.patientId === patientId),
      adviceHistory: this.adviceList.filter((a) => a.patientId === patientId),
    };
  }

  async listReferrals(): Promise<PortalReferralRecord[]> {
    return [...this.referrals].sort((a, b) => RISK_ORDER[b.severity] - RISK_ORDER[a.severity]);
  }

  async transitionReferralStatus(
    payload: TransitionReferralPayload
  ): Promise<PortalReferralRecord> {
    const idx = this.referrals.findIndex((r) => r.id === payload.referralId);
    if (idx === -1) {
      throw new Error("Referral record not found.");
    }
    const current = this.referrals[idx]!;
    if (
      current.status !== payload.nextStatus &&
      !VALID_REFERRAL_TRANSITIONS[current.status].includes(payload.nextStatus)
    ) {
      throw new Error(
        `Invalid referral status transition from ${current.status} to ${payload.nextStatus}.`
      );
    }

    const updated: PortalReferralRecord = {
      ...current,
      status: payload.nextStatus,
      destinationFacility:
        payload.destinationFacility?.trim() || current.destinationFacility,
      notes: payload.notes?.trim() || current.notes,
      updatedAtUtc: new Date().toISOString(),
    };
    this.referrals[idx] = updated;

    const pIdx = this.patients.findIndex((p) => p.id === current.patientId);
    if (pIdx !== -1) {
      this.patients[pIdx] = {
        ...this.patients[pIdx]!,
        referralStatus: payload.nextStatus,
        isNewSyncAlert: false,
      };
    }

    this.addAudit(
      payload.actorName,
      "DOCTOR",
      `REFERRAL_${payload.nextStatus}`,
      "REFERRAL",
      updated.id,
      `Transitioned referral for ${updated.patientName} from ${current.status} to ${payload.nextStatus}.`
    );
    return updated;
  }

  async listDoctorAdvice(): Promise<PortalDoctorAdvice[]> {
    return [...this.adviceList];
  }

  async sendDoctorAdvice(payload: SendDoctorAdvicePayload): Promise<PortalDoctorAdvice> {
    const patient = this.patients.find((p) => p.id === payload.patientId);
    if (!patient) {
      throw new Error("Patient not found.");
    }
    if (!payload.adviceText.trim()) {
      throw new Error("Advice text is required.");
    }

    const record: PortalDoctorAdvice = {
      id: `adv-${Date.now()}`,
      patientId: patient.id,
      patientName: patient.fullName,
      villageName: patient.villageName,
      targetAshaName: patient.assignedAshaName,
      adviceText: payload.adviceText.trim(),
      recommendRepeatScreening: payload.recommendRepeatScreening,
      recommendPhcAttendance: payload.recommendPhcAttendance,
      sendToAshaInbox: payload.sendToAshaInbox,
      deliveryStatus: payload.sendToAshaInbox ? "QUEUED_FOR_SYNC" : "DELIVERED",
      authorName: payload.actorName,
      createdAtUtc: new Date().toISOString(),
    };
    this.adviceList.unshift(record);
    this.addAudit(
      payload.actorName,
      "DOCTOR",
      "DOCTOR_ADVICE_SENT",
      "DOCTOR_ADVICE",
      record.id,
      `Issued follow-up advice for ${patient.fullName} to ASHA ${patient.assignedAshaName}.`
    );
    return record;
  }

  async getMaternalChildWatchlist(): Promise<PortalPatientSummary[]> {
    return this.patients.filter(
      (p) =>
        p.pregnancyStatus !== "NONE" ||
        p.categories.includes("PREGNANT") ||
        p.categories.includes("CHILD_UNDER_5")
    );
  }

  async listOutbreakInsights(): Promise<OutbreakInsightCard[]> {
    return [...this.insights];
  }

  async reviewOutbreakInsight(params: {
    insightId: string;
    decision: "CONFIRMED_OUTBREAK" | "FALSE_ALARM";
    actorName: string;
  }): Promise<OutbreakInsightCard> {
    const idx = this.insights.findIndex((i) => i.id === params.insightId);
    if (idx === -1) {
      throw new Error("Outbreak insight not found.");
    }
    const existing = this.insights[idx]!;
    const updated: OutbreakInsightCard = {
      ...existing,
      status: params.decision,
      reviewedBy: params.actorName,
      reviewedAtUtc: new Date().toISOString(),
    };
    this.insights[idx] = updated;

    if (params.decision === "CONFIRMED_OUTBREAK") {
      this.tasks.unshift({
        id: `tsk-${Date.now()}`,
        villageId: updated.villageId,
        villageName: updated.villageName,
        relatedInsightId: updated.id,
        taskType: "MEDICAL_CAMP",
        title: `Confirmed Signal Response: ${updated.villageName}`,
        description: `Doctor confirmed screening insight (${updated.syndromeCategory}). Coordinate medical camp & targeted screening.`,
        ownerName: "Rajesh Verma",
        priority: "URGENT",
        deadlineDate: "2026-12-19",
        status: "NEW",
        createdAtUtc: new Date().toISOString(),
      });
    }

    this.addAudit(
      params.actorName,
      "DOCTOR",
      params.decision,
      "OUTBREAK_INSIGHT",
      updated.id,
      `Marked ${updated.villageName} ${updated.syndromeCategory} as ${params.decision}.`
    );
    return updated;
  }

  async getSupervisorOverview(): Promise<SupervisorOverviewData> {
    const totalHouseholds = this.villages.reduce((s, v) => s + v.totalHouseholds, 0);
    const screenedHouseholds = this.villages.reduce((s, v) => s + v.screenedHouseholds, 0);

    return {
      dataSourceMode: "mock",
      escalationThresholdHours: this.escalationThresholdHours,
      kpis: {
        villagesCount: this.villages.length,
        visitsThisWeek: this.villages.reduce((s, v) => s + v.totalVisits7d, 0),
        highRiskCount: this.villages.reduce((s, v) => s + v.redCount + v.orangeCount, 0),
        activeAlertsCount: this.referrals.filter((r) => r.status !== "TREATED").length,
        unsyncedDevicesCount: this.ashaWorkers.filter((w) => w.pendingSyncCount > 0).length,
        activeAshaCount: this.ashaWorkers.filter((w) => w.accountStatus === "ACTIVE").length,
        householdCoveragePct:
          totalHouseholds > 0 ? Math.round((screenedHouseholds / totalHouseholds) * 100) : 0,
        pendingResponseTasksCount: this.tasks.filter(
          (t) => t.status !== "COMPLETED" && t.status !== "CANCELLED"
        ).length,
      },
      villages: [...this.villages],
      escalations: [
        {
          id: "esc-001",
          villageName: "Rampur North (Synthetic)",
          alertTitle: "Unresolved neonatal referral > threshold",
          alertAgeHours: 26,
          ownerName: "Kavita Jadhav",
          escalated: 26 >= this.escalationThresholdHours,
        },
        {
          id: "esc-002",
          villageName: "Dongargaon (Synthetic)",
          alertTitle: "ASHA sync overdue (96 hours)",
          alertAgeHours: 96,
          ownerName: "Mangal Bansode",
          escalated: 96 >= this.escalationThresholdHours,
        },
      ],
    };
  }

  async listVillages(): Promise<PortalVillageSummary[]> {
    return [...this.villages];
  }

  async getVillageDetail(villageId: string) {
    const village = this.villages.find((v) => v.id === villageId);
    if (!village) return null;
    return {
      village,
      ashaWorkers: this.ashaWorkers.filter((w) => w.villageId === villageId),
      assignments: this.assignments.filter((a) => a.villageId === villageId),
      tasks: this.tasks.filter((t) => t.villageId === villageId),
    };
  }

  async listAshaWorkers(): Promise<PortalAshaWorkerRecord[]> {
    return [...this.ashaWorkers];
  }

  async createAshaWorker(payload: CreateAshaWorkerPayload): Promise<PortalAshaWorkerRecord> {
    const village = this.villages.find((v) => v.id === payload.villageId);
    if (!village) throw new Error("Selected village does not exist.");
    const worker: PortalAshaWorkerRecord = {
      id: `asha-${Date.now()}`,
      workerCode: payload.workerCode.trim().toUpperCase(),
      fullName: payload.fullName.trim(),
      villageId: village.id,
      villageName: village.name,
      visitsThisWeek: 0,
      householdCoveragePct: 0,
      highRiskFlagsCount: 0,
      lastSyncAtUtc: new Date().toISOString(),
      daysSinceLastSync: 0,
      pendingSyncCount: 0,
      accountStatus: "ACTIVE",
      syncWarning3PlusDays: false,
    };
    this.ashaWorkers.unshift(worker);
    this.addAudit(
      payload.actorName,
      "SUPERVISOR",
      "ASHA_WORKER_CREATED",
      "USER",
      worker.id,
      `Created synthetic ASHA account ${worker.workerCode} assigned to ${village.name}.`
    );
    return worker;
  }

  async toggleAshaWorkerStatus(
    workerId: string,
    actorName: string
  ): Promise<PortalAshaWorkerRecord> {
    const idx = this.ashaWorkers.findIndex((w) => w.id === workerId);
    if (idx === -1) throw new Error("ASHA worker not found.");
    const current = this.ashaWorkers[idx]!;
    const nextStatus = current.accountStatus === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    const updated: PortalAshaWorkerRecord = { ...current, accountStatus: nextStatus };
    this.ashaWorkers[idx] = updated;
    this.addAudit(
      actorName,
      "SUPERVISOR",
      `ASHA_ACCOUNT_${nextStatus}`,
      "USER",
      updated.id,
      `Set account ${updated.workerCode} to ${nextStatus}.`
    );
    return updated;
  }

  async listDoctorAssignments(): Promise<PortalDoctorAssignment[]> {
    return [...this.assignments];
  }

  async createDoctorAssignment(
    payload: CreateDoctorAssignmentPayload
  ): Promise<PortalDoctorAssignment> {
    const village = this.villages.find((v) => v.id === payload.villageId);
    if (!village) throw new Error("Village not found.");
    if (
      payload.assignmentKind === "INDIVIDUAL_EXCEPTION" &&
      !payload.cannotTravelJustification?.trim()
    ) {
      throw new Error(
        "Individual critical patient visit requires documented cannot-travel justification."
      );
    }

    const record: PortalDoctorAssignment = {
      id: `asg-${Date.now()}`,
      assignmentKind: payload.assignmentKind,
      villageId: village.id,
      villageName: village.name,
      doctorName: payload.doctorName.trim(),
      scheduledDate: payload.scheduledDate,
      reason: payload.reason.trim(),
      priority: payload.priority,
      status: "ASSIGNED",
      patientLabel: payload.patientLabel?.trim() || undefined,
      cannotTravelJustification: payload.cannotTravelJustification?.trim() || undefined,
      createdBy: payload.actorName,
      createdAtUtc: new Date().toISOString(),
    };
    this.assignments.unshift(record);
    this.addAudit(
      payload.actorName,
      "SUPERVISOR",
      `DOCTOR_${payload.assignmentKind}_CREATED`,
      "ASSIGNMENT",
      record.id,
      `Assigned ${record.doctorName} (${payload.assignmentKind}) to ${village.name}.`
    );
    return record;
  }

  async listResponseTasks(): Promise<PortalResponseTask[]> {
    return [...this.tasks];
  }

  async createResponseTask(payload: CreateResponseTaskPayload): Promise<PortalResponseTask> {
    const village = this.villages.find((v) => v.id === payload.villageId);
    if (!village) throw new Error("Village not found.");
    const task: PortalResponseTask = {
      id: `tsk-${Date.now()}`,
      villageId: village.id,
      villageName: village.name,
      taskType: payload.taskType,
      title: payload.title.trim(),
      description: payload.description.trim(),
      ownerName: payload.ownerName.trim(),
      priority: payload.priority,
      deadlineDate: payload.deadlineDate,
      status: "ASSIGNED",
      createdAtUtc: new Date().toISOString(),
    };
    this.tasks.unshift(task);
    this.addAudit(
      payload.actorName,
      "SUPERVISOR",
      "RESPONSE_TASK_CREATED",
      "RESPONSE_TASK",
      task.id,
      `Created response task '${task.title}' for ${village.name}.`
    );
    return task;
  }

  async transitionResponseTask(params: {
    taskId: string;
    nextStatus: ResponseTaskStatus;
    completionNotes?: string;
    actorName: string;
  }): Promise<PortalResponseTask> {
    const idx = this.tasks.findIndex((t) => t.id === params.taskId);
    if (idx === -1) throw new Error("Response task not found.");
    const updated: PortalResponseTask = {
      ...this.tasks[idx]!,
      status: params.nextStatus,
      completionNotes: params.completionNotes?.trim() || this.tasks[idx]!.completionNotes,
    };
    this.tasks[idx] = updated;
    this.addAudit(
      params.actorName,
      "SUPERVISOR",
      `TASK_${params.nextStatus}`,
      "RESPONSE_TASK",
      updated.id,
      `Updated task '${updated.title}' to ${params.nextStatus}.`
    );
    return updated;
  }

  async updateEscalationThresholdHours(hours: number, actorName: string): Promise<number> {
    if (!Number.isFinite(hours) || hours < 1 || hours > 168) {
      throw new Error("Escalation threshold must be between 1 and 168 hours.");
    }
    this.escalationThresholdHours = Math.round(hours);
    this.addAudit(
      actorName,
      "SUPERVISOR",
      "ESCALATION_THRESHOLD_UPDATED",
      "SETTINGS",
      "escalation-threshold",
      `Updated alert escalation threshold to ${this.escalationThresholdHours} hours.`
    );
    return this.escalationThresholdHours;
  }

  async listAdvisories(): Promise<PortalAdvisoryRecord[]> {
    return [...this.advisories];
  }

  async publishAdvisory(payload: PublishAdvisoryPayload): Promise<PortalAdvisoryRecord> {
    const advisory: PortalAdvisoryRecord = {
      id: `bsa-${Date.now()}`,
      title: payload.title.trim(),
      messageBody: payload.messageBody.trim(),
      targetVillageName: payload.targetVillageName.trim(),
      priority: payload.priority,
      expiresAtUtc: payload.expiresAtUtc,
      deliveryState: "QUEUED_FOR_SYNC",
      publishedBy: payload.actorName,
      publishedAtUtc: new Date().toISOString(),
    };
    this.advisories.unshift(advisory);
    this.addAudit(
      payload.actorName,
      "SUPERVISOR",
      "ADVISORY_PUBLISHED",
      "ADVISORY",
      advisory.id,
      `Published advisory '${advisory.title}' to ${advisory.targetVillageName}.`
    );
    return advisory;
  }

  async listAuditEvents(role: UserRole): Promise<PortalAuditEvent[]> {
    return this.auditEvents.filter((e) => e.actorRole === role);
  }

  async globalSearch(role: UserRole, query: string): Promise<GlobalSearchResultItem[]> {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const results: GlobalSearchResultItem[] = [];

    if (role === "DOCTOR") {
      for (const p of this.patients) {
        if (`${p.fullName} ${p.villageName} ${p.householdLabel}`.toLowerCase().includes(q)) {
          results.push({
            id: p.id,
            kind: "PATIENT",
            title: p.fullName,
            subtitle: `${p.villageName} · ${p.ageSummary}`,
            href: `/doctor/patients/${p.id}`,
            badgeText: p.latestScreeningRiskLevel,
          });
        }
      }
      for (const r of this.referrals) {
        if (`${r.patientName} ${r.villageName} ${r.status}`.toLowerCase().includes(q)) {
          results.push({
            id: r.id,
            kind: "REFERRAL",
            title: `Referral: ${r.patientName}`,
            subtitle: `${r.status} · ${r.reasons[0] ?? ""}`,
            href: `/doctor/referrals`,
            badgeText: r.status,
          });
        }
      }
      return results.slice(0, 12);
    }

    // SUPERVISOR search stays strictly aggregated / operational — NO individual patient clinical identity leakage
    for (const v of this.villages) {
      if (`${v.name} ${v.statusReason}`.toLowerCase().includes(q)) {
        results.push({
          id: v.id,
          kind: "VILLAGE",
          title: v.name,
          subtitle: `Coverage ${Math.round((v.screenedHouseholds / v.totalHouseholds) * 100)}% · ${v.statusReason}`,
          href: `/supervisor/villages`,
          badgeText: v.status,
        });
      }
    }
    for (const w of this.ashaWorkers) {
      if (`${w.fullName} ${w.workerCode} ${w.villageName}`.toLowerCase().includes(q)) {
        results.push({
          id: w.id,
          kind: "ASHA_WORKER",
          title: `${w.fullName} (${w.workerCode})`,
          subtitle: `${w.villageName} · ${w.visitsThisWeek} visits/wk`,
          href: `/supervisor/asha-workers`,
          badgeText: w.syncWarning3PlusDays ? "Sync 3d+" : "Synced",
        });
      }
    }
    for (const t of this.tasks) {
      if (`${t.title} ${t.villageName} ${t.ownerName}`.toLowerCase().includes(q)) {
        results.push({
          id: t.id,
          kind: "TASK",
          title: t.title,
          subtitle: `${t.villageName} · Owner: ${t.ownerName}`,
          href: `/supervisor/outbreak-response`,
          badgeText: t.status,
        });
      }
    }
    return results.slice(0, 12);
  }

  async runAiClusterAnalysis(params: {
    villageId: string;
    syndromeCategory:
      | "FEVER_CLUSTER"
      | "RESPIRATORY_CLUSTER"
      | "DIARRHOEA_VOMITING"
      | "HEAT_ILLNESS_CLUSTER";
    actorName: string;
  }): Promise<PortalClusterAnalysisResult> {
    const village = this.villages.find((v) => v.id === params.villageId);
    const villageName = village?.name ?? "Assigned Village";
    const observed = village ? village.amberCount + village.orangeCount + village.redCount : 4;
    const smallCellSuppressed = observed > 0 && observed < 5;
    const zScore = Number(((observed - 3.0) / 1.5).toFixed(2));
    const ratio = Number((observed / 3.0).toFixed(2));

    this.addAudit(
      params.actorName,
      "DOCTOR",
      "OUTBREAK_CLUSTER_ANALYZED",
      "OUTBREAK_ANALYSIS",
      params.villageId,
      `Ran de-identified ${params.syndromeCategory} cluster scan for ${villageName}.`
    );

    return {
      analysisId: `an-mock-${Date.now()}`,
      villageId: params.villageId,
      villageName,
      syndromeCategory: params.syndromeCategory,
      periodLabel: "Last 7 Days",
      observedCountDisplay: smallCellSuppressed ? "<5 (suppressed for k-anonymity)" : String(observed),
      smallCellSuppressed,
      baselineMean: 3.0,
      zScore,
      anomalyRatio: ratio,
      attackRatePer1000:
        village && !smallCellSuppressed
          ? Number(((observed / village.estimatedPopulation) * 1000).toFixed(2))
          : null,
      signalLevel: !smallCellSuppressed && (zScore >= 2.5 || ratio >= 2.0) ? "ELEVATED_ANOMALY" : "WATCH",
      narrative: `[Deterministic Synthetic Preview] ${villageName} logged ${
        smallCellSuppressed ? "<5 (suppressed)" : observed
      } flagged screening(s) vs. baseline 3.0 for ${params.syndromeCategory.replaceAll("_", " ").toLowerCase()}. Medical Officer confirmation is required before declaring an outbreak.`,
      narrativeSource: "DETERMINISTIC_FALLBACK",
      aiSupportLabel: "Screening insight; clinical verification required.",
    };
  }

  async generateAggregateReport(roleScope: UserRole): Promise<PortalGeneratedReportResult> {
    const periodEnd = new Date().toISOString().slice(0, 10);
    const periodStart = new Date(Date.now() - 7 * 86400_000).toISOString().slice(0, 10);
    const totalVisits = this.villages.reduce((acc, v) => acc + v.totalVisits7d, 0);
    const totalHighRisk = this.villages.reduce((acc, v) => acc + v.orangeCount + v.redCount, 0);
    const screenedHh = this.villages.reduce((acc, v) => acc + v.screenedHouseholds, 0);
    const totalHh = Math.max(1, this.villages.reduce((acc, v) => acc + v.totalHouseholds, 0));
    const coveragePct = Number(((screenedHh / totalHh) * 100).toFixed(1));
    const smallCellSuppressed = this.villages.some(
      (v) => (v.redCount > 0 && v.redCount < 5) || (v.orangeCount > 0 && v.orangeCount < 5)
    );

    const rows = this.villages
      .map(
        (v) =>
          `| ${v.name} | ${v.totalVisits7d} | ${v.greenCount} | ${v.amberCount} | ${
            v.orangeCount > 0 && v.orangeCount < 5 ? "<5" : v.orangeCount
          } | ${v.redCount > 0 && v.redCount < 5 ? "<5" : v.redCount} |`
      )
      .join("\n");

    const executiveNarrative = `Across ${this.villages.length} villages (${periodStart} to ${periodEnd}), ${totalVisits} screenings and ${totalHighRisk} high-risk (ORANGE+RED) alerts were recorded with ${coveragePct}% household coverage.`;

    return {
      reportId: `rpt-mock-${Date.now()}`,
      roleScope,
      scopeLabel: roleScope === "DOCTOR" ? "PHC Clinical Catchment" : "Block Operations Catchment",
      periodStart,
      periodEnd,
      totalVisits,
      totalHighRisk,
      blockCoveragePct: coveragePct,
      smallCellSuppressed,
      executiveNarrative,
      narrativeSource: "DETERMINISTIC_FALLBACK",
      markdownReport: `# SwasthSetu Aggregate Health Report\nScope: ${roleScope} | Period: ${periodStart} to ${periodEnd}\n\n| Village | Visits 7d | GREEN | AMBER | ORANGE | RED |\n| :--- | :---: | :---: | :---: | :---: | :---: |\n${rows}\n\n## Executive Summary\n${executiveNarrative}`,
      cached: false,
      disclaimer: "De-identified synthetic aggregate report only; not a clinical diagnosis.",
    };
  }
}

export const mockPortalService = new MockPortalService();
