import { publicConfig } from "@/lib/env";
import {
  MOCK_AGGREGATE_AI_SUMMARY,
  MOCK_ASHA_WORKERS,
  MOCK_BLOCK_USERS,
  MOCK_BROADCAST_ADVISORIES,
  MOCK_CLINICAL_CASES,
  MOCK_DOCTOR_ADVICE,
  MOCK_DOCTOR_ASSIGNMENTS,
  MOCK_DOCTOR_OVERVIEW,
  MOCK_HEALTH_REPORTS,
  MOCK_OUTBREAK_ALERTS,
  MOCK_RESPONSE_TASKS,
  MOCK_SUPERVISOR_OVERVIEW,
  MOCK_SUPERVISOR_VILLAGES,
  MOCK_VILLAGE_SIGNALS,
} from "./mock/portalData";
import type {
  AggregateSignalSummary,
  AshaWorkerOperationalRecord,
  BlockUserRecord,
  BroadcastAdvisoryItem,
  ClinicalCaseRecord,
  DoctorAdviceRecord,
  DoctorAssignmentRecord,
  DoctorOverviewData,
  HealthReportData,
  OutbreakAlertSignal,
  ResponseTaskItem,
  SupervisorOverviewData,
  UserRole,
  VillageHealthSignal,
  VillageOperationalRecord,
} from "@/types/domain";

/**
 * Role-isolated service facade for Doctor and Supervisor portals.
 * Uses mock data by default (`NEXT_PUBLIC_DATA_MODE=mock`) and supports live `sync-api`
 * endpoints when `NEXT_PUBLIC_DATA_MODE=api` is configured.
 */
async function tryFetchApi<T>(path: string): Promise<T | null> {
  if (publicConfig.dataMode !== "api" || !publicConfig.apiBaseUrl) {
    return null;
  }
  try {
    const res = await fetch(`${publicConfig.apiBaseUrl.replace(/\/$/, "")}${path}`, {
      cache: "no-store",
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { success?: boolean; data?: T };
    return body.success && body.data ? body.data : null;
  } catch {
    return null;
  }
}

export async function getDoctorOverview(role: UserRole): Promise<DoctorOverviewData> {
  if (role !== "DOCTOR") throw new Error("FORBIDDEN_ROLE");
  const live = await tryFetchApi<DoctorOverviewData>("/dashboard/overview?days=14");
  return live ?? MOCK_DOCTOR_OVERVIEW;
}

export async function getClinicalCases(role: UserRole): Promise<ClinicalCaseRecord[]> {
  if (role !== "DOCTOR") throw new Error("FORBIDDEN_ROLE");
  const live = await tryFetchApi<{ items: ClinicalCaseRecord[] }>("/patients?page=1&page_size=50");
  return live?.items ?? MOCK_CLINICAL_CASES;
}

export async function getClinicalCaseById(
  role: UserRole,
  patientId: string
): Promise<ClinicalCaseRecord | null> {
  if (role !== "DOCTOR") throw new Error("FORBIDDEN_ROLE");
  const live = await tryFetchApi<ClinicalCaseRecord>(`/patients/${encodeURIComponent(patientId)}`);
  if (live) return live;
  return MOCK_CLINICAL_CASES.find((c) => c.id === patientId) ?? MOCK_CLINICAL_CASES[0] ?? null;
}

export async function getDoctorAdvices(role: UserRole): Promise<DoctorAdviceRecord[]> {
  if (role !== "DOCTOR") throw new Error("FORBIDDEN_ROLE");
  return MOCK_DOCTOR_ADVICE;
}

export async function getOutbreakInsights(role: UserRole): Promise<{
  summary: AggregateSignalSummary;
  signals: VillageHealthSignal[];
}> {
  if (role !== "DOCTOR") throw new Error("FORBIDDEN_ROLE");
  return {
    summary: MOCK_AGGREGATE_AI_SUMMARY,
    signals: MOCK_VILLAGE_SIGNALS,
  };
}

export async function getDoctorReports(role: UserRole): Promise<HealthReportData> {
  if (role !== "DOCTOR") throw new Error("FORBIDDEN_ROLE");
  return MOCK_HEALTH_REPORTS;
}

// ---------------------------------------------------------------------------
// Supervisor Operational Aggregates
// ---------------------------------------------------------------------------

export async function getSupervisorOverview(role: UserRole): Promise<SupervisorOverviewData> {
  if (role !== "SUPERVISOR") throw new Error("FORBIDDEN_ROLE");
  return MOCK_SUPERVISOR_OVERVIEW;
}

export async function getSupervisorVillages(role: UserRole): Promise<VillageOperationalRecord[]> {
  if (role !== "SUPERVISOR") throw new Error("FORBIDDEN_ROLE");
  const live = await tryFetchApi<VillageOperationalRecord[]>("/villages");
  return live ?? MOCK_SUPERVISOR_VILLAGES;
}

export async function getSupervisorVillageById(
  role: UserRole,
  villageId: string
): Promise<VillageOperationalRecord | null> {
  if (role !== "SUPERVISOR") throw new Error("FORBIDDEN_ROLE");
  return (
    MOCK_SUPERVISOR_VILLAGES.find((v) => v.id === villageId) ??
    MOCK_SUPERVISOR_VILLAGES[0] ??
    null
  );
}

export async function getSupervisorWorkers(
  role: UserRole
): Promise<AshaWorkerOperationalRecord[]> {
  if (role !== "SUPERVISOR") throw new Error("FORBIDDEN_ROLE");
  const live = await tryFetchApi<AshaWorkerOperationalRecord[]>("/workers");
  return live ?? MOCK_ASHA_WORKERS;
}

export async function getSupervisorWorkerById(
  role: UserRole,
  workerId: string
): Promise<AshaWorkerOperationalRecord | null> {
  if (role !== "SUPERVISOR") throw new Error("FORBIDDEN_ROLE");
  return MOCK_ASHA_WORKERS.find((w) => w.id === workerId) ?? MOCK_ASHA_WORKERS[0] ?? null;
}

export async function getSupervisorAssignments(role: UserRole): Promise<DoctorAssignmentRecord[]> {
  if (role !== "SUPERVISOR") throw new Error("FORBIDDEN_ROLE");
  return MOCK_DOCTOR_ASSIGNMENTS;
}

export async function getSupervisorOutbreakCenter(role: UserRole): Promise<{
  alerts: OutbreakAlertSignal[];
  tasks: ResponseTaskItem[];
}> {
  if (role !== "SUPERVISOR") throw new Error("FORBIDDEN_ROLE");
  return {
    alerts: MOCK_OUTBREAK_ALERTS,
    tasks: MOCK_RESPONSE_TASKS,
  };
}

export async function getSupervisorUsers(role: UserRole): Promise<BlockUserRecord[]> {
  if (role !== "SUPERVISOR") throw new Error("FORBIDDEN_ROLE");
  return MOCK_BLOCK_USERS;
}

export async function getSupervisorBroadcasts(role: UserRole): Promise<BroadcastAdvisoryItem[]> {
  if (role !== "SUPERVISOR") throw new Error("FORBIDDEN_ROLE");
  return MOCK_BROADCAST_ADVISORIES;
}
