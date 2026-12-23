import type { UserRole } from "@/types/domain";
import type {
  CreateAshaWorkerPayload,
  CreateDoctorAssignmentPayload,
  CreateResponseTaskPayload,
  PortalService,
  PublishAdvisoryPayload,
  SendDoctorAdvicePayload,
  TransitionReferralPayload,
} from "@/services/portalService";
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

interface ApiEnvelope<T> {
  ok: boolean;
  data?: T;
  error?: { code: string; message: string };
}

/**
 * HTTP API implementation of PortalService for NEXT_PUBLIC_DATA_MODE=api.
 * Communicates strictly with versioned Express / Next BFF routes using session cookies.
 */
export class HttpPortalService implements PortalService {
  readonly mode = "api" as const;
  private readonly customFetch?: typeof fetch;
  private readonly responseCache = new Map<string, { value: unknown; expiresAt: number }>();
  private readonly inFlightGets = new Map<string, Promise<unknown>>();
  private readonly cacheTtlMs = 20_000;

  constructor(
    private readonly baseUrl: string,
    fetchImpl?: typeof fetch
  ) {
    this.customFetch = fetchImpl;
  }

  clearCache(): void {
    this.responseCache.clear();
    this.inFlightGets.clear();
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const normalizedBase = this.baseUrl.replace(/\/+$/, "").replace(/\/api\/v1$/, "");
    const resolvedPath =
      normalizedBase === "/api/portal"
        ? path.replace(/^\/api\/v1/, "")
        : path;
    const url = `${normalizedBase}${resolvedPath}`;
    const method = (init?.method ?? "GET").toUpperCase();

    if (method !== "GET") {
      this.responseCache.clear();
    } else {
      const cached = this.responseCache.get(url);
      if (cached && cached.expiresAt > Date.now()) {
        return cached.value as T;
      }
      const pending = this.inFlightGets.get(url);
      if (pending) {
        return pending as Promise<T>;
      }
    }

    const execute = async (): Promise<T> => {
      const reqInit: RequestInit = {
        ...init,
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(init?.headers ?? {}),
        },
      };
      const res = this.customFetch
        ? await this.customFetch(url, reqInit)
        : await globalThis.fetch(url, reqInit);

      const json = (await res.json().catch(() => null)) as ApiEnvelope<T> | null;
      if (!res.ok || !json?.ok || json.data === undefined) {
        throw new Error(json?.error?.message ?? `Backend request failed (${res.status})`);
      }

      if (method === "GET") {
        this.responseCache.set(url, {
          value: json.data,
          expiresAt: Date.now() + this.cacheTtlMs,
        });
      }
      return json.data;
    };

    if (method === "GET") {
      const promise = execute().finally(() => {
        this.inFlightGets.delete(url);
      });
      this.inFlightGets.set(url, promise);
      return promise;
    }

    return execute();
  }

  getDoctorOverview(): Promise<DoctorOverviewData> {
    return this.request<DoctorOverviewData>("/api/v1/doctor/overview");
  }

  listTriageQueue(filter: TriageFilterParams = {}): Promise<PortalPatientSummary[]> {
    const params = new URLSearchParams();
    if (filter.search) params.set("search", filter.search);
    if (filter.category && filter.category !== "ALL") params.set("category", filter.category);
    if (filter.villageId) params.set("villageId", filter.villageId);
    if (filter.riskLevel && filter.riskLevel !== "ALL") params.set("riskLevel", filter.riskLevel);
    if (filter.referralStatus && filter.referralStatus !== "ALL") {
      params.set("status", filter.referralStatus);
    }
    if (filter.dateFrom) params.set("dateFrom", filter.dateFrom);
    if (filter.dateTo) params.set("dateTo", filter.dateTo);
    const qs = params.toString();
    return this.request<PortalPatientSummary[]>(
      `/api/v1/portal/triage-queue${qs ? `?${qs}` : ""}`
    );
  }

  getPatientDetail(patientId: string): Promise<PortalPatientDetail | null> {
    return this.request<PortalPatientDetail | null>(
      `/api/v1/patients/${encodeURIComponent(patientId)}`
    );
  }

  listReferrals(): Promise<PortalReferralRecord[]> {
    return this.request<PortalReferralRecord[]>("/api/v1/referrals");
  }

  transitionReferralStatus(payload: TransitionReferralPayload): Promise<PortalReferralRecord> {
    return this.request<PortalReferralRecord>(
      `/api/v1/portal/referrals/${encodeURIComponent(payload.referralId)}/status`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      }
    );
  }

  listDoctorAdvice(): Promise<PortalDoctorAdvice[]> {
    return this.request<PortalDoctorAdvice[]>("/api/v1/referrals/advice");
  }

  sendDoctorAdvice(payload: SendDoctorAdvicePayload): Promise<PortalDoctorAdvice> {
    return this.request<PortalDoctorAdvice>("/api/v1/portal/referrals/advice", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  getMaternalChildWatchlist(): Promise<PortalPatientSummary[]> {
    return this.request<PortalPatientSummary[]>("/api/v1/patients/watchlist");
  }

  listOutbreakInsights(): Promise<OutbreakInsightCard[]> {
    return this.request<OutbreakInsightCard[]>("/api/v1/analytics/outbreak-insights");
  }

  reviewOutbreakInsight(params: {
    insightId: string;
    decision: "CONFIRMED_OUTBREAK" | "FALSE_ALARM";
    actorName: string;
  }): Promise<OutbreakInsightCard> {
    return this.request<OutbreakInsightCard>(
      `/api/v1/analytics/outbreak-insights/${encodeURIComponent(params.insightId)}/review`,
      {
        method: "POST",
        body: JSON.stringify(params),
      }
    );
  }

  getSupervisorOverview(): Promise<SupervisorOverviewData> {
    return this.request<SupervisorOverviewData>("/api/v1/supervisor/overview");
  }

  listVillages(): Promise<PortalVillageSummary[]> {
    return this.request<PortalVillageSummary[]>("/api/v1/portal/villages");
  }

  getVillageDetail(villageId: string): Promise<{
    village: PortalVillageSummary;
    ashaWorkers: PortalAshaWorkerRecord[];
    assignments: PortalDoctorAssignment[];
    tasks: PortalResponseTask[];
  } | null> {
    return this.request(`/api/v1/supervisor/villages/${encodeURIComponent(villageId)}`);
  }

  listAshaWorkers(): Promise<PortalAshaWorkerRecord[]> {
    return this.request<PortalAshaWorkerRecord[]>("/api/v1/supervisor/asha-workers");
  }

  createAshaWorker(payload: CreateAshaWorkerPayload): Promise<PortalAshaWorkerRecord> {
    return this.request<PortalAshaWorkerRecord>("/api/v1/portal/supervisor/asha-workers", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  toggleAshaWorkerStatus(workerId: string, actorName: string): Promise<PortalAshaWorkerRecord> {
    return this.request<PortalAshaWorkerRecord>(
      `/api/v1/portal/supervisor/asha-workers/${encodeURIComponent(workerId)}/toggle`,
      {
        method: "POST",
        body: JSON.stringify({ actorName }),
      }
    );
  }

  listDoctorAssignments(): Promise<PortalDoctorAssignment[]> {
    return this.request<PortalDoctorAssignment[]>("/api/v1/supervisor/doctor-assignments");
  }

  createDoctorAssignment(payload: CreateDoctorAssignmentPayload): Promise<PortalDoctorAssignment> {
    return this.request<PortalDoctorAssignment>("/api/v1/portal/supervisor/doctor-assignments", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  listResponseTasks(): Promise<PortalResponseTask[]> {
    return this.request<PortalResponseTask[]>("/api/v1/supervisor/response-tasks");
  }

  createResponseTask(payload: CreateResponseTaskPayload): Promise<PortalResponseTask> {
    return this.request<PortalResponseTask>("/api/v1/portal/supervisor/response-tasks", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  transitionResponseTask(params: {
    taskId: string;
    nextStatus: ResponseTaskStatus;
    completionNotes?: string;
    actorName: string;
  }): Promise<PortalResponseTask> {
    return this.request<PortalResponseTask>(
      `/api/v1/portal/supervisor/response-tasks/${encodeURIComponent(params.taskId)}/status`,
      {
        method: "PATCH",
        body: JSON.stringify(params),
      }
    );
  }

  updateEscalationThresholdHours(hours: number, actorName: string): Promise<number> {
    return this.request<number>("/api/v1/supervisor/escalation-threshold", {
      method: "PUT",
      body: JSON.stringify({ hours, actorName }),
    });
  }

  listAdvisories(): Promise<PortalAdvisoryRecord[]> {
    return this.request<PortalAdvisoryRecord[]>("/api/v1/supervisor/advisories");
  }

  publishAdvisory(payload: PublishAdvisoryPayload): Promise<PortalAdvisoryRecord> {
    return this.request<PortalAdvisoryRecord>("/api/v1/portal/supervisor/advisories", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  listAuditEvents(role: UserRole): Promise<PortalAuditEvent[]> {
    return this.request<PortalAuditEvent[]>(
      `/api/v1/audit?role=${encodeURIComponent(role)}`
    );
  }

  globalSearch(role: UserRole, query: string): Promise<GlobalSearchResultItem[]> {
    return this.request<GlobalSearchResultItem[]>(
      `/api/v1/search?role=${encodeURIComponent(role)}&q=${encodeURIComponent(query)}`
    );
  }

  runAiClusterAnalysis(params: {
    villageId: string;
    syndromeCategory:
      | "FEVER_CLUSTER"
      | "RESPIRATORY_CLUSTER"
      | "DIARRHOEA_VOMITING"
      | "HEAT_ILLNESS_CLUSTER";
    actorName: string;
  }): Promise<PortalClusterAnalysisResult> {
    return this.request<PortalClusterAnalysisResult>("/api/v1/analytics/analyze-cluster", {
      method: "POST",
      body: JSON.stringify(params),
    });
  }

  generateAggregateReport(roleScope: UserRole): Promise<PortalGeneratedReportResult> {
    return this.request<PortalGeneratedReportResult>("/api/v1/reports/generate", {
      method: "POST",
      body: JSON.stringify({ roleScope }),
    });
  }
}
