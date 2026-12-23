import { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import {
  assertUuid,
  CacheKeys,
  DefaultCacheTtlSeconds,
  NotFoundError,
  ValidationError,
  type AuditRepository,
  type DbTransactionManager,
  type RedisCacheService,
  type UserRole,
} from "@swasthsetu/data-layer";
import { parsePaginationQuery, sendSuccess } from "../../shared/response";
import type { AnalyticsBridgeService } from "../analytics/analyticsBridge.service";

function portalCacheKeysForScope(scopeKey: string): string[] {
  const dateKey = new Date().toISOString().slice(0, 10);
  return [
    CacheKeys.doctorDashboard(scopeKey, dateKey),
    CacheKeys.supervisorDashboard(scopeKey, dateKey),
    `portal:villages:${scopeKey}`,
    `portal:doctor-assignments:${scopeKey}`,
    `portal:outbreak-insights:${scopeKey}:20`,
    `portal:outbreak-insights:${scopeKey}:50`,
    `portal:asha-workers:${scopeKey}:20`,
    `portal:asha-workers:${scopeKey}:50`,
    `portal:response-tasks:${scopeKey}:20`,
    `portal:response-tasks:${scopeKey}:50`,
    `portal:advisories:${scopeKey}:20`,
    `portal:advisories:${scopeKey}:50`,
    `portal:audit:${scopeKey}:20`,
    `portal:audit:${scopeKey}:50`,
  ];
}

export async function invalidatePortalScopes(
  cache: RedisCacheService,
  l1Cache: Map<string, { value: unknown; expiresAtMs: number }>,
  scopeKeys: readonly string[]
): Promise<void> {
  l1Cache.clear();
  const uniqueScopes = [...new Set(scopeKeys.filter((k) => k.trim().length > 0))];
  const keys = uniqueScopes.flatMap((scope) => portalCacheKeysForScope(scope));
  await Promise.allSettled(keys.map((k) => cache.delete(k)));
}

function mapScreeningToLegacyRisk(level: string | null | undefined): "CRITICAL" | "WARNING" | "NORMAL" {
  const normalized = (level ?? "").toUpperCase();
  if (normalized === "RED" || normalized === "CRITICAL") return "CRITICAL";
  if (normalized === "ORANGE" || normalized === "AMBER" || normalized === "WARNING") {
    return "WARNING";
  }
  return "NORMAL";
}

function normalizeScreeningLevel(level: string | null | undefined): "RED" | "ORANGE" | "AMBER" | "GREEN" {
  const normalized = (level ?? "").toUpperCase();
  if (normalized === "RED" || normalized === "CRITICAL") return "RED";
  if (normalized === "ORANGE") return "ORANGE";
  if (normalized === "AMBER" || normalized === "WARNING") return "AMBER";
  return "GREEN";
}

function formatVitalsSummaryFromRows(
  vitals: Array<{ type: string; value: number; unit: string }> | null | undefined
): string {
  if (!vitals || vitals.length === 0) return "No vitals captured yet";
  const byType = new Map<string, { value: number; unit: string }>();
  for (const v of vitals) {
    if (!byType.has(v.type)) byType.set(v.type, v);
  }
  const parts: string[] = [];
  const sys = byType.get("BP_SYSTOLIC");
  const dia = byType.get("BP_DIASTOLIC");
  if (sys && dia) {
    parts.push(`BP ${Math.round(sys.value)}/${Math.round(dia.value)} mmHg`);
  }
  const temp = byType.get("TEMPERATURE");
  if (temp) {
    parts.push(`Temp ${temp.value} ${temp.unit === "degC" ? "°C" : "°F"}`);
  }
  const spo2 = byType.get("SPO2");
  if (spo2) {
    parts.push(`SpO2 ${Math.round(spo2.value)}%`);
  }
  const rr = byType.get("RESPIRATORY_RATE");
  if (rr) {
    parts.push(`RR ${Math.round(rr.value)}/min`);
  }
  const sugar = byType.get("BLOOD_SUGAR");
  if (sugar) {
    parts.push(`Sugar ${Math.round(sugar.value)} mg/dL`);
  }
  return parts.length > 0 ? parts.join(" • ") : "Recorded vitals available";
}

/**
 * Web Portal API routes powering Doctor and Supervisor dashboards via HttpPortalService.
 * Uses PostgreSQL as authoritative store and optional Redis caching for dashboard summaries.
 */
export function createPortalRouter(deps: {
  db: DbTransactionManager;
  cache: RedisCacheService;
  l1Cache?: Map<string, { value: unknown; expiresAtMs: number }>;
  auditRepo: AuditRepository;
  analyticsBridge: AnalyticsBridgeService;
  authenticate: (req: Request, res: Response, next: NextFunction) => Promise<void>;
  requireRoles: (
    roles: readonly UserRole[],
    label: string
  ) => (req: Request, res: Response, next: NextFunction) => Promise<void>;
}): Router {
  const router = Router();
  router.use(deps.authenticate);

  const scopeFor = (actor: { assignedPhcIds: readonly string[]; userId: string }): string =>
    actor.assignedPhcIds[0] ?? actor.userId;

  const l1Cache =
    deps.l1Cache ?? new Map<string, { value: unknown; expiresAtMs: number }>();
  const inFlightReads = new Map<string, Promise<unknown>>();

  const withCachedRead = async <T>(
    key: string,
    ttlSeconds: number,
    loader: () => Promise<T>
  ): Promise<T> => {
    const l1Hit = l1Cache.get(key);
    if (l1Hit && l1Hit.expiresAtMs > Date.now()) {
      return l1Hit.value as T;
    }

    const existingFlight = inFlightReads.get(key);
    if (existingFlight) {
      return existingFlight as Promise<T>;
    }

    const runLoad = (async () => {
      const cached = await deps.cache.get<T>(key);
      if (cached !== null) {
        if (l1Cache.size > 200) l1Cache.clear();
        l1Cache.set(key, { value: cached, expiresAtMs: Date.now() + Math.min(ttlSeconds, 10) * 1000 });
        return cached;
      }
      const fresh = await loader();
      if (l1Cache.size > 200) l1Cache.clear();
      l1Cache.set(key, { value: fresh, expiresAtMs: Date.now() + Math.min(ttlSeconds, 10) * 1000 });
      await deps.cache.setWithTTL(key, fresh, ttlSeconds);
      return fresh;
    })();

    inFlightReads.set(key, runLoad);
    try {
      return await runLoad;
    } finally {
      inFlightReads.delete(key);
    }
  };

  const invalidatePortalCaches = async (scopeKey: string): Promise<void> => {
    await invalidatePortalScopes(deps.cache, l1Cache, [scopeKey]);
  };

  // ── Doctor Overview (Redis-cached summary + single-SQL PostgreSQL query) ──
  router.get(
    "/doctor/overview",
    deps.requireRoles(["DOCTOR", "SYSTEM_ADMIN"], "doctor portal overview"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const scopeKey = scopeFor(actor);
        const dateKey = new Date().toISOString().slice(0, 10);
        const cacheKey = CacheKeys.doctorDashboard(scopeKey, dateKey);

        const data = await withCachedRead(
          cacheKey,
          DefaultCacheTtlSeconds.dashboardSummary,
          () =>
            deps.db.withAuthorizedTransaction(actor, async (tx) => {
              const singleRes = await tx.query<{
                total_screened: number;
                new_count: number;
                reviewed_count: number;
                referred_count: number;
                treated_count: number;
                critical_cases: Array<{
                  patient_id: string;
                  full_name: string;
                  approx_age_years: number | null;
                  gender: string | null;
                  pregnancy_status: string | null;
                  household_label: string | null;
                  village_id: string;
                  village_name: string;
                  phc_name: string | null;
                  assigned_asha_name: string | null;
                  screening_risk_level: string;
                  referral_status: string | null;
                  reasons: string[] | null;
                  vitals: Array<{ type: string; value: number; unit: string }> | null;
                  recorded_at: string;
                }>;
              }>(
                `WITH ref_agg AS (
                   SELECT
                     COUNT(*) FILTER (WHERE status = 'NEW')::int AS new_count,
                     COUNT(*) FILTER (WHERE status = 'REVIEWED')::int AS reviewed_count,
                     COUNT(*) FILTER (WHERE status = 'REFERRED')::int AS referred_count,
                     COUNT(*) FILTER (WHERE status = 'TREATED')::int AS treated_count
                   FROM referrals
                 ),
                 latest_crit AS (
                   SELECT DISTINCT ON (hv.patient_id)
                          hv.id AS visit_id,
                          hv.patient_id,
                          hm.full_name,
                          hm.approx_age_years,
                          hm.gender,
                          hm.pregnancy_status,
                          COALESCE(hh.household_label, 'Protected') AS household_label,
                          hv.village_id,
                          v.name AS village_name,
                          COALESCE(p.name, 'Assigned PHC') AS phc_name,
                          COALESCE(u_asha.full_name, 'Assigned ASHA') AS assigned_asha_name,
                          re.id AS eval_id,
                          COALESCE(re.screening_risk_level::text, CASE re.risk_category WHEN 'CRITICAL' THEN 'RED' WHEN 'WARNING' THEN 'ORANGE' ELSE 'GREEN' END) AS screening_risk_level,
                          hv.recorded_at,
                          (
                            SELECT r.status::text
                            FROM referrals r
                            WHERE r.patient_id = hv.patient_id
                            ORDER BY r.created_at DESC
                            LIMIT 1
                          ) AS referral_status
                   FROM health_visits hv
                   JOIN household_members hm ON hm.id = hv.patient_id
                   LEFT JOIN households hh ON hh.id = hm.household_id
                   JOIN villages v ON v.id = hv.village_id
                   LEFT JOIN phcs p ON p.id = v.phc_id
                   LEFT JOIN users u_asha ON u_asha.id = hv.asha_worker_id
                   JOIN risk_evaluations re ON re.visit_id = hv.id
                   ORDER BY hv.patient_id, hv.recorded_at DESC
                 ),
                 crit AS (
                   SELECT lc.*,
                          COALESCE(
                            (SELECT json_agg(rer.reason_text)
                             FROM risk_evaluation_reasons rer
                             WHERE rer.risk_evaluation_id = lc.eval_id),
                            '[]'::json
                          ) AS reasons,
                          COALESCE(
                            (SELECT json_agg(json_build_object(
                               'type', vv.measurement_type,
                               'value', vv.numeric_value::float8,
                               'unit', vv.unit
                             ) ORDER BY vv.measured_at ASC)
                             FROM visit_vitals vv
                             WHERE vv.visit_id = lc.visit_id),
                            '[]'::json
                          ) AS vitals
                   FROM latest_crit lc
                   WHERE lc.screening_risk_level IN ('RED', 'ORANGE')
                   ORDER BY CASE lc.screening_risk_level WHEN 'RED' THEN 0 WHEN 'ORANGE' THEN 1 ELSE 2 END, lc.recorded_at DESC
                   LIMIT 10
                 )
                 SELECT
                   (SELECT COUNT(DISTINCT patient_id)::int FROM health_visits) AS total_screened,
                   (SELECT new_count FROM ref_agg) AS new_count,
                   (SELECT reviewed_count FROM ref_agg) AS reviewed_count,
                   (SELECT referred_count FROM ref_agg) AS referred_count,
                   (SELECT treated_count FROM ref_agg) AS treated_count,
                   COALESCE((SELECT json_agg(crit) FROM crit), '[]'::json) AS critical_cases`
              );
              const row = singleRes.rows[0];
              const criticalCases = row?.critical_cases ?? [];
              const referralCounts: Record<string, number> = {
                NEW: row?.new_count ?? 0,
                REVIEWED: row?.reviewed_count ?? 0,
                REFERRED: row?.referred_count ?? 0,
                TREATED: row?.treated_count ?? 0,
              };

              return {
                dataSourceMode: "api",
                kpis: {
                  totalScreened: row?.total_screened ?? 0,
                  newHighRiskCount: referralCounts.NEW ?? 0,
                  criticalCount: criticalCases.filter((r) => normalizeScreeningLevel(r.screening_risk_level) === "RED")
                    .length,
                  awaitingReviewCount: referralCounts.NEW ?? 0,
                  referredCount: referralCounts.REFERRED ?? 0,
                  followUpDueCount: 0,
                },
                recentCriticalCases: criticalCases.map((r) => {
                  const screeningLevel = normalizeScreeningLevel(r.screening_risk_level);
                  const categories: string[] = [];
                  if (r.pregnancy_status && r.pregnancy_status !== "NONE") categories.push("PREGNANT");
                  if (typeof r.approx_age_years === "number" && r.approx_age_years < 5) categories.push("CHILD_UNDER_5");
                  if (typeof r.approx_age_years === "number" && r.approx_age_years >= 60) categories.push("ELDERLY");
                  if (categories.length === 0) categories.push("GENERAL");
                  const reasons =
                    r.reasons && r.reasons.length > 0 ? r.reasons : ["Rule-evaluated high-risk alert"];
                  return {
                    id: r.patient_id,
                    fullName: r.full_name,
                    ageSummary:
                      typeof r.approx_age_years === "number" ? `${r.approx_age_years}y` : "Recorded",
                    ageYears: r.approx_age_years ?? 0,
                    gender: r.gender === "MALE" ? "MALE" : r.gender === "OTHER" ? "OTHER" : "FEMALE",
                    householdLabel: r.household_label ?? "Protected",
                    villageId: r.village_id,
                    villageName: r.village_name,
                    phcName: r.phc_name ?? "Assigned PHC",
                    assignedAshaName: r.assigned_asha_name ?? "Assigned ASHA",
                    categories,
                    pregnancyStatus: r.pregnancy_status ?? "NONE",
                    latestRiskLevel: mapScreeningToLegacyRisk(screeningLevel),
                    latestScreeningRiskLevel: screeningLevel,
                    latestReasons: reasons,
                    latestVitalsSummary: formatVitalsSummaryFromRows(r.vitals),
                    latestVisitAtUtc: r.recorded_at,
                    referralStatus: r.referral_status ?? "NEW",
                    isNewSyncAlert: (r.referral_status ?? "NEW") === "NEW",
                    followUpDueAtUtc: null,
                    isSyntheticDemo: true,
                  };
                }),
                referralCounts,
                villageConcerns: [],
              };
            })
        );

        sendSuccess(req, res, data);
      } catch (err) {
        next(err);
      }
    }
  );

  // ── Supervisor Overview (Redis-cached de-identified block summary + single-SQL query) ──
  router.get(
    "/supervisor/overview",
    deps.requireRoles(["SUPERVISOR", "SYSTEM_ADMIN"], "supervisor portal overview"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const scopeKey = scopeFor(actor);
        const dateKey = new Date().toISOString().slice(0, 10);
        const cacheKey = CacheKeys.supervisorDashboard(scopeKey, dateKey);

        const data = await withCachedRead(
          cacheKey,
          DefaultCacheTtlSeconds.dashboardSummary,
          () =>
            deps.db.withAuthorizedTransaction(actor, async (tx) => {
              const singleRes = await tx.query<{
                visits_7d: number;
                open_tasks: number;
                asha_count: number;
                unsynced_devices: number;
                villages: Array<{
                  id: string;
                  name: string;
                  phc_name: string;
                  estimated_population: number | null;
                  assigned_doctor_name: string | null;
                  asha_count: number | null;
                  total_households: number | null;
                  screened_households: number | null;
                  visits_7d: number | null;
                  green_count: number | null;
                  amber_count: number | null;
                  orange_count: number | null;
                  red_count: number | null;
                  open_tasks_count: number | null;
                  last_data_at: string | null;
                }>;
              }>(
                `WITH vm AS (
                   SELECT * FROM app_get_supervisor_village_metrics()
                 ),
                 am AS (
                   SELECT * FROM app_get_supervisor_asha_metrics()
                 ),
                 vlist AS (
                   SELECT v.id, v.name, p.name AS phc_name, v.estimated_population,
                          COALESCE((
                            SELECT u.full_name
                            FROM doctor_village_assignments dva
                            JOIN users u ON u.id = dva.doctor_user_id
                            WHERE dva.village_id = v.id AND dva.status <> 'CANCELLED'
                            ORDER BY dva.created_at DESC
                            LIMIT 1
                          ), 'Assigned PHC Doctor') AS assigned_doctor_name,
                          COALESCE(vm.asha_count, 1) AS asha_count,
                          COALESCE(vm.total_households, 0) AS total_households,
                          COALESCE(vm.screened_households, 0) AS screened_households,
                          COALESCE(vm.visits_7d, 0) AS visits_7d,
                          COALESCE(vm.green_count, 0) AS green_count,
                          COALESCE(vm.amber_count, 0) AS amber_count,
                          COALESCE(vm.orange_count, 0) AS orange_count,
                          COALESCE(vm.red_count, 0) AS red_count,
                          COALESCE(vm.open_tasks_count, 0) AS open_tasks_count,
                          vm.last_data_at
                   FROM villages v
                   JOIN phcs p ON p.id = v.phc_id
                   LEFT JOIN vm ON vm.village_id = v.id
                   WHERE v.status = 'ACTIVE'
                   ORDER BY v.name ASC
                 )
                 SELECT
                   COALESCE((SELECT SUM(visits_7d)::int FROM vm), 0) AS visits_7d,
                   (SELECT COUNT(*)::int FROM response_tasks WHERE status IN ('NEW', 'ASSIGNED', 'IN_PROGRESS')) AS open_tasks,
                   (SELECT COUNT(*)::int FROM asha_worker_profiles) AS asha_count,
                   COALESCE((
                     SELECT COUNT(*)::int
                     FROM am
                     WHERE last_sync_at IS NULL OR last_sync_at < NOW() - INTERVAL '3 days'
                   ), 0) AS unsynced_devices,
                   COALESCE((SELECT json_agg(vlist) FROM vlist), '[]'::json) AS villages`
              );
              const row = singleRes.rows[0];
              const rawVillages = row?.villages ?? [];
              const mappedVillages = rawVillages.map((v) => {
                const greenCount = Number(v.green_count ?? 0);
                const amberCount = Number(v.amber_count ?? 0);
                const orangeCount = Number(v.orange_count ?? 0);
                const redCount = Number(v.red_count ?? 0);
                const totalHouseholds = Number(v.total_households ?? 0);
                const screenedHouseholds = Number(v.screened_households ?? 0);
                const visits7d = Number(v.visits_7d ?? 0);
                const status: "CRITICAL" | "WARNING" | "NORMAL" =
                  redCount > 0 ? "CRITICAL" : orangeCount > 0 || amberCount > 0 ? "WARNING" : "NORMAL";
                const statusReason =
                  redCount > 0
                    ? `${redCount} Urgent (RED) and ${orangeCount} Prompt (ORANGE) screenings require follow-up`
                    : orangeCount > 0 || amberCount > 0
                      ? `${orangeCount} Prompt (ORANGE) and ${amberCount} Recheck (AMBER) screenings recorded`
                      : visits7d > 0
                        ? `${visits7d} field screenings recorded in past 7 days`
                        : "Live PostgreSQL village operational summary";
                return {
                  id: v.id,
                  name: v.name,
                  phcName: v.phc_name,
                  assignedDoctorName: v.assigned_doctor_name ?? "Assigned PHC Doctor",
                  ashaCount: Number(v.asha_count ?? 1),
                  totalHouseholds: Math.max(totalHouseholds, screenedHouseholds),
                  screenedHouseholds,
                  totalVisits7d: visits7d,
                  greenCount,
                  amberCount,
                  orangeCount,
                  redCount,
                  status,
                  statusReason,
                  lastDataAtUtc: v.last_data_at ?? new Date().toISOString(),
                  estimatedPopulation: v.estimated_population ?? 1000,
                };
              });

              const totalHouseholdsAll = mappedVillages.reduce((acc, v) => acc + v.totalHouseholds, 0);
              const totalScreenedAll = mappedVillages.reduce((acc, v) => acc + v.screenedHouseholds, 0);
              const highRiskTotal = mappedVillages.reduce(
                (acc, v) => acc + v.redCount + v.orangeCount,
                0
              );
              const escalations = mappedVillages
                .filter((v) => v.redCount > 0 || v.orangeCount > 0)
                .map((v) => ({
                  id: `esc-${v.id}`,
                  villageName: v.name,
                  alertTitle:
                    v.redCount > 0
                      ? `${v.redCount} RED urgent & ${v.orangeCount} ORANGE screening alerts`
                      : `${v.orangeCount} ORANGE prompt clinical review alerts`,
                  alertAgeHours: Math.max(
                    1,
                    Math.round((Date.now() - Date.parse(v.lastDataAtUtc)) / 3_600_000)
                  ),
                  ownerName: v.assignedDoctorName,
                  escalated: v.redCount > 0,
                }));

              return {
                dataSourceMode: "api",
                escalationThresholdHours: 24,
                kpis: {
                  villagesCount: mappedVillages.length,
                  visitsThisWeek: row?.visits_7d ?? mappedVillages.reduce((a, v) => a + v.totalVisits7d, 0),
                  highRiskCount: highRiskTotal,
                  activeAlertsCount: highRiskTotal,
                  unsyncedDevicesCount: row?.unsynced_devices ?? 0,
                  activeAshaCount: row?.asha_count ?? 0,
                  householdCoveragePct:
                    totalHouseholdsAll > 0
                      ? Math.min(100, Math.round((totalScreenedAll / totalHouseholdsAll) * 100))
                      : 0,
                  pendingResponseTasksCount: row?.open_tasks ?? 0,
                },
                villages: mappedVillages,
                escalations,
              };
            })
        );

        sendSuccess(req, res, data);
      } catch (err) {
        next(err);
      }
    }
  );

  // ── Supervisor Operations Lists ──
  router.get(
    "/supervisor/asha-workers",
    deps.requireRoles(["SUPERVISOR", "SYSTEM_ADMIN"], "asha worker monitoring"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const { pageSize } = parsePaginationQuery(req);
        const rows = await withCachedRead(
          `portal:asha-workers:${scopeFor(actor)}:${pageSize}`,
          60,
          () =>
            deps.db.withAuthorizedTransaction(actor, async (tx) => {
              const result = await tx.query<{
                id: string;
                worker_code: string;
                full_name: string;
                status: string;
                primary_village_id: string | null;
                primary_village_name: string | null;
                visits_7d: number | null;
                high_risk_count: number | null;
                total_households: number | null;
                screened_households: number | null;
                last_sync_at: string | null;
              }>(
                `WITH am AS (
                   SELECT * FROM app_get_supervisor_asha_metrics()
                 )
                 SELECT u.id, a.worker_code, u.full_name, u.status,
                        am.primary_village_id::text, am.primary_village_name,
                        COALESCE(am.visits_7d, 0) AS visits_7d,
                        COALESCE(am.high_risk_count, 0) AS high_risk_count,
                        COALESCE(am.total_households, 0) AS total_households,
                        COALESCE(am.screened_households, 0) AS screened_households,
                        am.last_sync_at::text
                 FROM asha_worker_profiles a
                 JOIN users u ON u.id = a.user_id
                 LEFT JOIN am ON am.user_id = u.id
                 ORDER BY u.full_name ASC
                 LIMIT $1`,
                [pageSize]
              );
              const nowMs = Date.now();
              return result.rows.map((r) => {
                const lastSync = r.last_sync_at ?? new Date().toISOString();
                const daysSinceLastSync = r.last_sync_at
                  ? Math.max(0, Math.floor((nowMs - Date.parse(r.last_sync_at)) / 86_400_000))
                  : 0;
                const totalHh = Number(r.total_households ?? 0);
                const screenedHh = Number(r.screened_households ?? 0);
                const householdCoveragePct =
                  totalHh > 0 ? Math.min(100, Math.round((screenedHh / totalHh) * 100)) : 0;
                return {
                  id: r.id,
                  workerCode: r.worker_code,
                  fullName: r.full_name,
                  villageId: r.primary_village_id ?? actor.assignedVillageIds[0] ?? "",
                  villageName: r.primary_village_name ?? "Assigned Village",
                  visitsThisWeek: Number(r.visits_7d ?? 0),
                  householdCoveragePct,
                  highRiskFlagsCount: Number(r.high_risk_count ?? 0),
                  lastSyncAtUtc: lastSync,
                  daysSinceLastSync,
                  pendingSyncCount: 0,
                  accountStatus: r.status === "ACTIVE" ? "ACTIVE" : "INACTIVE",
                  syncWarning3PlusDays: Boolean(r.last_sync_at && daysSinceLastSync >= 3),
                };
              });
            })
        );
        sendSuccess(req, res, rows);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    "/supervisor/response-tasks",
    deps.requireRoles(["SUPERVISOR", "DOCTOR", "SYSTEM_ADMIN"], "response tasks list"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const { pageSize } = parsePaginationQuery(req);
        const rows = await withCachedRead(
          `portal:response-tasks:${scopeFor(actor)}:${pageSize}`,
          45,
          () =>
            deps.db.withAuthorizedTransaction(actor, async (tx) => {
              const result = await tx.query<{
                id: string;
                village_id: string;
                task_type: string;
                title: string;
                description: string;
                priority: string;
                status: string;
                due_at: string;
                created_at: string;
              }>(
                `SELECT id, village_id, task_type, title, description, priority, status, due_at, created_at
                 FROM response_tasks
                 ORDER BY created_at DESC
                 LIMIT $1`,
                [pageSize]
              );
              return result.rows.map((r) => ({
                id: r.id,
                villageId: r.village_id,
                villageName: "Assigned Village",
                taskType: r.task_type,
                title: r.title,
                description: r.description,
                ownerName: "Field Team",
                priority: r.priority,
                deadlineDate: String(r.due_at).slice(0, 10),
                status: r.status,
                createdAtUtc: r.created_at,
              }));
            })
        );
        sendSuccess(req, res, rows);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    "/supervisor/advisories",
    deps.requireRoles(["SUPERVISOR", "DOCTOR", "SYSTEM_ADMIN"], "advisories list"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const { pageSize } = parsePaginationQuery(req);
        const rows = await withCachedRead(
          `portal:advisories:${scopeFor(actor)}:${pageSize}`,
          60,
          () =>
            deps.db.withAuthorizedTransaction(actor, async (tx) => {
              const result = await tx.query<{
                id: string;
                title: string;
                message_body: string;
                priority: string;
                expires_at: string | null;
                published_at: string;
              }>(
                `SELECT id, title, message_body, priority, expires_at, published_at
                 FROM advisories
                 ORDER BY published_at DESC
                 LIMIT $1`,
                [pageSize]
              );
              return result.rows.map((r) => ({
                id: r.id,
                title: r.title,
                messageBody: r.message_body,
                targetVillageName: "Assigned Block Villages",
                priority: r.priority,
                expiresAtUtc: r.expires_at ?? new Date().toISOString(),
                deliveryState: "PUBLISHED",
                publishedBy: "Block Supervisor",
                publishedAtUtc: r.published_at,
              }));
            })
        );
        sendSuccess(req, res, rows);
      } catch (err) {
        next(err);
      }
    }
  );

  // ── Outbreak Insights (PostgreSQL + AI Bridge + Report Maker) ──
  router.get(
    "/analytics/outbreak-insights",
    deps.requireRoles(["DOCTOR", "SUPERVISOR", "SYSTEM_ADMIN"], "outbreak insights"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const { pageSize } = parsePaginationQuery(req);
        const rows = await withCachedRead(
          `portal:outbreak-insights:${scopeFor(actor)}:${pageSize}`,
          60,
          () =>
            deps.db.withAuthorizedTransaction(actor, async (tx) => {
              const resRows = await tx.query<{
                id: string;
                village_id: string;
                symptom_category: string;
                aggregate_case_count: number;
                baseline_case_count: string | null;
                population_denominator: number | null;
                attack_rate_per_1000: string | null;
                summary_text: string;
                verification_status: string;
              }>(
                `SELECT id, village_id, symptom_category, aggregate_case_count,
                        baseline_case_count::text, population_denominator,
                        attack_rate_per_1000::text, summary_text, verification_status
                 FROM outbreak_analyses
                 ORDER BY created_at DESC
                 LIMIT $1`,
                [pageSize]
              );
              return resRows.rows.map((r) => ({
                id: r.id,
                villageId: r.village_id,
                villageName: "Assigned Village",
                syndromeCategory: r.symptom_category,
                periodLabel: "Recent Screening Window",
                recentCount: r.aggregate_case_count,
                baselineCount: r.baseline_case_count ? Number.parseFloat(r.baseline_case_count) : 0,
                populationDenominator: r.population_denominator,
                attackRatePer1000: r.attack_rate_per_1000
                  ? Number.parseFloat(r.attack_rate_per_1000)
                  : null,
                reasonText: r.summary_text,
                status:
                  r.verification_status === "CONFIRMED_OUTBREAK" ||
                  r.verification_status === "FALSE_ALARM"
                    ? r.verification_status
                    : "UNREVIEWED",
                aiSupportLabel: "Screening insight; clinical verification required.",
              }));
            })
        );
        sendSuccess(req, res, rows);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/analytics/analyze-cluster",
    deps.requireRoles(["DOCTOR", "SUPERVISOR", "SYSTEM_ADMIN"], "AI cluster analysis"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const body = (req.body ?? {}) as {
          villageId?: string;
          syndromeCategory?:
            | "FEVER_CLUSTER"
            | "RESPIRATORY_CLUSTER"
            | "DIARRHOEA_VOMITING"
            | "HEAT_ILLNESS_CLUSTER";
        };
        const villageId = assertUuid(
          body.villageId ?? actor.assignedVillageIds[0] ?? "",
          "villageId"
        );
        const category = body.syndromeCategory ?? "FEVER_CLUSTER";
        const analysis = await deps.analyticsBridge.runClusterAnalysis(actor, {
          villageId,
          syndromeCategory: category,
        });
        await invalidatePortalCaches(scopeFor(actor));
        sendSuccess(req, res, analysis);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/reports/generate",
    deps.requireRoles(["DOCTOR", "SUPERVISOR", "SYSTEM_ADMIN"], "aggregate AI report generation"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const roleScope = actor.roles.includes("DOCTOR") ? "DOCTOR" : "SUPERVISOR";
        const report = await deps.analyticsBridge.generateReport(actor, roleScope);
        sendSuccess(req, res, report);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    "/referrals",
    deps.requireRoles(["DOCTOR", "SYSTEM_ADMIN"], "doctor referrals list"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const { pageSize } = parsePaginationQuery(req);
        const rows = await deps.db.withAuthorizedTransaction(actor, async (tx) => {
          const result = await tx.query<{
            id: string;
            patient_id: string;
            patient_name: string | null;
            village_id: string;
            village_name: string | null;
            severity: string;
            referral_reasons: string[] | null;
            status: string;
            destination_facility: string | null;
            created_at: string;
            updated_at: string;
          }>(
            `SELECT r.id, r.patient_id, hm.full_name AS patient_name, r.village_id,
                    v.name AS village_name, r.severity, r.referral_reasons,
                    r.status, r.destination_facility, r.created_at, r.updated_at
             FROM referrals r
             LEFT JOIN household_members hm ON hm.id = r.patient_id
             LEFT JOIN villages v ON v.id = r.village_id
             ORDER BY r.created_at DESC
             LIMIT $1`,
            [pageSize]
          );
          return result.rows.map((r) => ({
            id: r.id,
            patientId: r.patient_id,
            patientName: r.patient_name ?? "Patient Record",
            villageId: r.village_id,
            villageName: r.village_name ?? "Assigned Village",
            severity: r.severity === "CRITICAL" ? "RED" : "ORANGE",
            reasons:
              Array.isArray(r.referral_reasons) && r.referral_reasons.length > 0
                ? r.referral_reasons
                : ["Clinical review item from PostgreSQL"],
            status: r.status,
            destinationFacility: r.destination_facility,
            notes: null,
            assignedDoctorName: "Assigned PHC Doctor",
            createdAtUtc: r.created_at,
            updatedAtUtc: r.updated_at,
          }));
        });
        sendSuccess(req, res, rows);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    "/referrals/advice",
    deps.requireRoles(["DOCTOR", "SYSTEM_ADMIN"], "doctor advice list"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const { pageSize } = parsePaginationQuery(req);
        const rows = await deps.db.withAuthorizedTransaction(actor, async (tx) => {
          const result = await tx.query<{
            id: string;
            patient_id: string;
            patient_name: string | null;
            village_name: string | null;
            target_asha_name: string | null;
            advice_text: string;
            recommend_repeat_screening: boolean;
            recommend_phc_attendance: boolean;
            send_to_asha_inbox: boolean;
            delivery_status: string;
            created_at: string;
          }>(
            `SELECT da.id, da.patient_id,
                    hm.full_name AS patient_name,
                    v.name AS village_name,
                    asha.full_name AS target_asha_name,
                    da.advice_text, da.recommend_repeat_screening,
                    da.recommend_phc_attendance, da.send_to_asha_inbox, da.delivery_status, da.created_at
             FROM doctor_advice da
             LEFT JOIN household_members hm ON hm.id = da.patient_id
             LEFT JOIN villages v ON v.id = hm.village_id
             LEFT JOIN users asha ON asha.id = da.target_asha_user_id
             ORDER BY da.created_at DESC
             LIMIT $1`,
            [pageSize]
          );
          return result.rows.map((r) => ({
            id: r.id,
            patientId: r.patient_id,
            patientName: r.patient_name ?? "Patient Record",
            villageName: r.village_name ?? "Assigned Village",
            targetAshaName: r.target_asha_name ?? "Assigned ASHA",
            adviceText: r.advice_text,
            recommendRepeatScreening: r.recommend_repeat_screening,
            recommendPhcAttendance: r.recommend_phc_attendance,
            sendToAshaInbox: r.send_to_asha_inbox,
            deliveryStatus: r.delivery_status === "QUEUED" ? "QUEUED_FOR_SYNC" : r.delivery_status,
            authorName: "PHC Medical Officer",
            createdAtUtc: r.created_at,
          }));
        });
        sendSuccess(req, res, rows);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    "/portal/triage-queue",
    deps.requireRoles(["DOCTOR", "SYSTEM_ADMIN"], "portal triage queue"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const villageIdParam =
          typeof req.query.villageId === "string" && req.query.villageId.trim()
            ? assertUuid(req.query.villageId.trim(), "villageId")
            : null;
        const searchParam =
          typeof req.query.search === "string" && req.query.search.trim()
            ? `%${req.query.search.trim()}%`
            : null;
        const categoryParam =
          typeof req.query.category === "string" && req.query.category.trim() !== ""
            ? req.query.category.trim()
            : null;
        const riskLevelParam =
          typeof req.query.riskLevel === "string" &&
          req.query.riskLevel.trim() !== "" &&
          req.query.riskLevel.trim() !== "ALL"
            ? req.query.riskLevel.trim().toUpperCase()
            : null;
        const statusParam =
          typeof req.query.status === "string" &&
          req.query.status.trim() !== "" &&
          req.query.status.trim() !== "ALL"
            ? req.query.status.trim().toUpperCase()
            : null;

        const triageKey = `l1:triage:${scopeFor(actor)}:${villageIdParam ?? ""}:${searchParam ?? ""}:${categoryParam ?? ""}:${riskLevelParam ?? ""}:${statusParam ?? ""}`;
        const cachedTriage = l1Cache.get(triageKey);
        const rows =
          cachedTriage && cachedTriage.expiresAtMs > Date.now()
            ? (cachedTriage.value as unknown[])
            : await (() => {
                const existing = inFlightReads.get(triageKey);
                if (existing) return existing as Promise<unknown[]>;
                const flight = deps.db
                  .withAuthorizedTransaction(actor, async (tx) => {
          const result = await tx.query<{
            id: string;
            full_name: string;
            approx_age_years: number | null;
            gender: string;
            pregnancy_status: string;
            gestation_weeks: number | null;
            household_label: string | null;
            village_id: string;
            village_name: string;
            phc_name: string | null;
            assigned_asha_name: string | null;
            screening_risk_level: string | null;
            latest_visit_at: string | null;
            referral_status: string | null;
            reasons: string[] | null;
            vitals: Array<{ type: string; value: number; unit: string }> | null;
          }>(
            `SELECT hm.id, hm.full_name, hm.approx_age_years, hm.gender,
                    hm.pregnancy_status, hm.gestation_weeks,
                    COALESCE(hh.household_label, 'Authorized Household') AS household_label,
                    hm.village_id, v.name AS village_name,
                    COALESCE(p.name, 'Assigned PHC') AS phc_name,
                    COALESCE(u_asha.full_name, 'Assigned ASHA') AS assigned_asha_name,
                    COALESCE(
                      re.screening_risk_level::text,
                      CASE re.risk_category
                        WHEN 'CRITICAL' THEN 'RED'
                        WHEN 'WARNING' THEN 'AMBER'
                        ELSE 'GREEN'
                      END
                    ) AS screening_risk_level,
                    hv.recorded_at AS latest_visit_at,
                    COALESCE(ref.status::text, 'NEW') AS referral_status,
                    COALESCE(
                      (SELECT json_agg(rer.reason_text)
                       FROM risk_evaluation_reasons rer
                       WHERE rer.risk_evaluation_id = re.id),
                      '[]'::json
                    ) AS reasons,
                    COALESCE(
                      (SELECT json_agg(json_build_object(
                         'type', vv.measurement_type,
                         'value', vv.numeric_value::float8,
                         'unit', vv.unit
                       ) ORDER BY vv.measured_at ASC)
                       FROM visit_vitals vv
                       WHERE vv.visit_id = hv.id),
                      '[]'::json
                    ) AS vitals
             FROM household_members hm
             JOIN villages v ON v.id = hm.village_id
             LEFT JOIN phcs p ON p.id = v.phc_id
             LEFT JOIN households hh ON hh.id = hm.household_id
             LEFT JOIN LATERAL (
               SELECT id, asha_worker_id, recorded_at
               FROM health_visits
               WHERE patient_id = hm.id
               ORDER BY recorded_at DESC
               LIMIT 1
             ) hv ON true
             LEFT JOIN risk_evaluations re ON re.visit_id = hv.id
             LEFT JOIN users u_asha ON u_asha.id = hv.asha_worker_id
             LEFT JOIN LATERAL (
               SELECT status
               FROM referrals
               WHERE patient_id = hm.id
               ORDER BY created_at DESC
               LIMIT 1
             ) ref ON true
             WHERE ($1::uuid IS NULL OR hm.village_id = $1::uuid)
               AND ($2::text IS NULL OR hm.full_name ILIKE $2)
               AND (
                 $3::text IS NULL
                 OR ($3 = 'PREGNANT' AND hm.pregnancy_status <> 'NONE')
                 OR ($3 = 'CHILD_UNDER_5' AND COALESCE(hm.approx_age_years, 99) < 5)
                 OR ($3 = 'ELDERLY' AND COALESCE(hm.approx_age_years, 0) >= 60)
                 OR $3 NOT IN ('PREGNANT', 'CHILD_UNDER_5', 'ELDERLY')
               )
               AND (
                 $4::text IS NULL
                 OR COALESCE(
                      re.screening_risk_level::text,
                      CASE re.risk_category WHEN 'CRITICAL' THEN 'RED' WHEN 'WARNING' THEN 'AMBER' ELSE 'GREEN' END
                    ) = $4
                 OR ($4 = 'CRITICAL' AND COALESCE(re.screening_risk_level::text, re.risk_category::text) IN ('RED', 'CRITICAL'))
                 OR ($4 = 'WARNING' AND COALESCE(re.screening_risk_level::text, re.risk_category::text) IN ('ORANGE', 'AMBER', 'WARNING'))
                 OR ($4 = 'NORMAL' AND COALESCE(re.screening_risk_level::text, re.risk_category::text) IN ('GREEN', 'NORMAL'))
               )
               AND ($5::text IS NULL OR COALESCE(ref.status::text, 'NEW') = $5)
             ORDER BY CASE COALESCE(re.screening_risk_level::text, CASE re.risk_category WHEN 'CRITICAL' THEN 'RED' WHEN 'WARNING' THEN 'AMBER' ELSE 'GREEN' END)
                        WHEN 'RED' THEN 0
                        WHEN 'ORANGE' THEN 1
                        WHEN 'AMBER' THEN 2
                        ELSE 3
                      END,
                      COALESCE(hv.recorded_at, hm.created_at) DESC
             LIMIT 50`,
            [villageIdParam, searchParam, categoryParam, riskLevelParam, statusParam]
          );
          return result.rows.map((r) => {
            const screeningLevel = normalizeScreeningLevel(r.screening_risk_level);
            const categories: string[] = [];
            if (r.pregnancy_status && r.pregnancy_status !== "NONE") categories.push("PREGNANT");
            if (typeof r.approx_age_years === "number" && r.approx_age_years < 5) categories.push("CHILD_UNDER_5");
            if (typeof r.approx_age_years === "number" && r.approx_age_years >= 60) categories.push("ELDERLY");
            if (categories.length === 0) categories.push("GENERAL");
            const reasons =
              r.reasons && r.reasons.length > 0
                ? r.reasons
                : [screeningLevel === "GREEN" ? "Routine screening recorded" : "Synced from PostgreSQL"];
            return {
              id: r.id,
              fullName: r.full_name,
              ageSummary:
                r.pregnancy_status !== "NONE"
                  ? `${r.approx_age_years ?? 24}y (${r.pregnancy_status})`
                  : r.approx_age_years !== null
                    ? `${r.approx_age_years}y`
                    : "Recorded",
              ageYears: r.approx_age_years ?? 0,
              gender: r.gender === "MALE" ? "MALE" : r.gender === "OTHER" ? "OTHER" : "FEMALE",
              householdLabel: r.household_label ?? "Authorized Household",
              villageId: r.village_id,
              villageName: r.village_name,
              phcName: r.phc_name ?? "Assigned PHC",
              assignedAshaName: r.assigned_asha_name ?? "Assigned ASHA",
              categories,
              pregnancyStatus: r.pregnancy_status ?? "NONE",
              gestationWeeks: r.gestation_weeks ?? undefined,
              latestRiskLevel: mapScreeningToLegacyRisk(screeningLevel),
              latestScreeningRiskLevel: screeningLevel,
              latestReasons: reasons,
              latestVitalsSummary: formatVitalsSummaryFromRows(r.vitals),
              latestVisitAtUtc: r.latest_visit_at ?? new Date().toISOString(),
              referralStatus: r.referral_status ?? "NEW",
              isNewSyncAlert: (screeningLevel === "RED" || screeningLevel === "ORANGE") && (r.referral_status ?? "NEW") === "NEW",
              followUpDueAtUtc: null,
              isSyntheticDemo: true,
            };
          });
        })
                  .then((data) => {
                    if (l1Cache.size > 200) l1Cache.clear();
                    l1Cache.set(triageKey, { value: data, expiresAtMs: Date.now() + 5_000 });
                    return data;
                  });
                inFlightReads.set(triageKey, flight);
                return flight.finally(() => {
                  inFlightReads.delete(triageKey);
                });
              })();
        sendSuccess(req, res, rows);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    "/audit",
    deps.requireRoles(["DOCTOR", "SUPERVISOR", "SYSTEM_ADMIN"], "audit history"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const { pageSize } = parsePaginationQuery(req);
        const rows = await withCachedRead(
          `portal:audit:${scopeFor(actor)}:${pageSize}`,
          15,
          () =>
            deps.db.withAuthorizedTransaction(actor, async (tx) => {
              const result = await tx.query<{
                id: string;
                actor_role: string;
                action: string;
                entity_type: string;
                entity_id: string | null;
                created_at: string;
              }>(
                `SELECT id, actor_role, action, entity_type, entity_id, created_at
                 FROM audit_events
                 ORDER BY created_at DESC
                 LIMIT $1`,
                [pageSize]
              );
              return result.rows.map((r) => ({
                id: r.id,
                actorName: r.actor_role,
                actorRole: r.actor_role === "DOCTOR" ? "DOCTOR" : "SUPERVISOR",
                action: r.action,
                entityType: r.entity_type,
                entityId: r.entity_id ?? "",
                summary: `${r.action} on ${r.entity_type}`,
                createdAtUtc: r.created_at,
              }));
            })
        );
        sendSuccess(req, res, rows);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    "/search",
    deps.requireRoles(["DOCTOR", "SUPERVISOR", "SYSTEM_ADMIN"], "scoped portal search"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
        if (!q) {
          sendSuccess(req, res, []);
          return;
        }
        const pattern = `%${q}%`;
        const isDoctor = actor.roles.includes("DOCTOR") || actor.roles.includes("SYSTEM_ADMIN");

        const results = await deps.db.withAuthorizedTransaction(actor, async (tx) => {
          const queryRes = await tx.query<{ kind: "VILLAGE" | "PATIENT"; id: string; label: string }>(
            `(SELECT 'VILLAGE' AS kind, id, name AS label FROM villages WHERE name ILIKE $1 LIMIT 5)
             UNION ALL
             (SELECT 'PATIENT' AS kind, id, full_name AS label FROM household_members WHERE $2::boolean AND full_name ILIKE $1 LIMIT 5)`,
            [pattern, isDoctor]
          );

          return queryRes.rows.map((row) =>
            row.kind === "VILLAGE"
              ? {
                  id: row.id,
                  kind: "VILLAGE" as const,
                  title: row.label,
                  subtitle: "Village coverage & signals",
                  href: isDoctor
                    ? `/doctor/triage?villageId=${row.id}`
                    : `/supervisor/villages?villageId=${row.id}`,
                  badgeText: "Village",
                }
              : {
                  id: row.id,
                  kind: "PATIENT" as const,
                  title: row.label,
                  subtitle: "Authorized patient clinical profile",
                  href: `/doctor/patients/${row.id}`,
                  badgeText: "Patient",
                }
          );
        });

        sendSuccess(req, res, results);
      } catch (err) {
        next(err);
      }
    }
  );

  // ── Remaining Portal Workflow Endpoints for HttpPortalService 1:1 Parity ──
  router.get(
    "/portal/villages",
    deps.requireRoles(["DOCTOR", "SUPERVISOR", "SYSTEM_ADMIN"], "portal villages list"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const rows = await withCachedRead(
          `portal:villages:${scopeFor(actor)}`,
          DefaultCacheTtlSeconds.villageSummary,
          () =>
            deps.db.withAuthorizedTransaction(actor, async (tx) => {
              const result = await tx.query<{
                id: string;
                name: string;
                phc_name: string;
                estimated_population: number | null;
                assigned_doctor_name: string | null;
                asha_count: number | null;
                total_households: number | null;
                screened_households: number | null;
                visits_7d: number | null;
                green_count: number | null;
                amber_count: number | null;
                orange_count: number | null;
                red_count: number | null;
                last_data_at: string | null;
              }>(
                `WITH vm AS (
                   SELECT * FROM app_get_supervisor_village_metrics()
                 )
                 SELECT v.id, v.name, p.name AS phc_name, v.estimated_population,
                        COALESCE((
                          SELECT u.full_name
                          FROM doctor_village_assignments dva
                          JOIN users u ON u.id = dva.doctor_user_id
                          WHERE dva.village_id = v.id AND dva.status <> 'CANCELLED'
                          ORDER BY dva.created_at DESC
                          LIMIT 1
                        ), 'Assigned PHC Doctor') AS assigned_doctor_name,
                        COALESCE(vm.asha_count, 1) AS asha_count,
                        COALESCE(vm.total_households, 0) AS total_households,
                        COALESCE(vm.screened_households, 0) AS screened_households,
                        COALESCE(vm.visits_7d, 0) AS visits_7d,
                        COALESCE(vm.green_count, 0) AS green_count,
                        COALESCE(vm.amber_count, 0) AS amber_count,
                        COALESCE(vm.orange_count, 0) AS orange_count,
                        COALESCE(vm.red_count, 0) AS red_count,
                        vm.last_data_at::text
                 FROM villages v
                 JOIN phcs p ON p.id = v.phc_id
                 LEFT JOIN vm ON vm.village_id = v.id
                 WHERE v.status = 'ACTIVE'
                 ORDER BY v.name ASC`
              );
              return result.rows.map((v) => {
                const greenCount = Number(v.green_count ?? 0);
                const amberCount = Number(v.amber_count ?? 0);
                const orangeCount = Number(v.orange_count ?? 0);
                const redCount = Number(v.red_count ?? 0);
                const totalHouseholds = Number(v.total_households ?? 0);
                const screenedHouseholds = Number(v.screened_households ?? 0);
                const totalVisits7d = Number(v.visits_7d ?? 0);
                const status: "CRITICAL" | "WARNING" | "NORMAL" =
                  redCount > 0 ? "CRITICAL" : orangeCount > 0 || amberCount > 0 ? "WARNING" : "NORMAL";
                const statusReason =
                  redCount > 0
                    ? `${redCount} Urgent (RED) & ${orangeCount} Prompt (ORANGE) active cases`
                    : orangeCount > 0 || amberCount > 0
                      ? `${orangeCount} Prompt & ${amberCount} Recheck cases`
                      : "Active village in PostgreSQL";
                return {
                  id: v.id,
                  name: v.name,
                  phcName: v.phc_name,
                  assignedDoctorName: v.assigned_doctor_name ?? "Assigned PHC Doctor",
                  ashaCount: Number(v.asha_count ?? 1),
                  totalHouseholds: Math.max(totalHouseholds, screenedHouseholds),
                  screenedHouseholds,
                  totalVisits7d,
                  greenCount,
                  amberCount,
                  orangeCount,
                  redCount,
                  status,
                  statusReason,
                  lastDataAtUtc: v.last_data_at ?? new Date().toISOString(),
                  estimatedPopulation: v.estimated_population ?? 1000,
                };
              });
            })
        );
        sendSuccess(req, res, rows);
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    "/portal/referrals/:referralId/status",
    deps.requireRoles(["DOCTOR", "SYSTEM_ADMIN"], "portal referral transition"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const referralId = assertUuid(String(req.params.referralId ?? ""), "referralId");
        const body = (req.body ?? {}) as { nextStatus?: string; destinationFacility?: string; notes?: string };
        const updated = await deps.db.withAuthorizedTransaction(actor, async (tx) => {
          const rowRes = await tx.query<{
            id: string;
            patient_id: string;
            village_id: string;
            severity: string;
            status: string;
            destination_facility: string | null;
            created_at: string;
            updated_at: string;
          }>(
            `UPDATE referrals
             SET status = $2::referral_status,
                 destination_facility = COALESCE($3, destination_facility),
                 updated_at = NOW()
             WHERE id = $1
             RETURNING id, patient_id, village_id, severity, status, destination_facility, created_at, updated_at`,
            [referralId, body.nextStatus ?? "REVIEWED", body.destinationFacility ?? null]
          );
          const r = rowRes.rows[0];
          if (!r) throw new NotFoundError("Referral not found.");
          return {
            id: r.id,
            patientId: r.patient_id,
            patientName: "Patient Record",
            villageId: r.village_id,
            villageName: "Assigned Village",
            severity: r.severity === "CRITICAL" ? "RED" : "ORANGE",
            reasons: ["Transitioned via Doctor Portal"],
            status: r.status,
            destinationFacility: r.destination_facility,
            notes: body.notes ?? null,
            assignedDoctorName: actor.roles[0] ?? "DOCTOR",
            createdAtUtc: r.created_at,
            updatedAtUtc: r.updated_at,
          };
        });
        await invalidatePortalCaches(scopeFor(actor));
        sendSuccess(req, res, updated);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/portal/referrals/advice",
    deps.requireRoles(["DOCTOR", "SYSTEM_ADMIN"], "portal send doctor advice"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const body = (req.body ?? {}) as {
          patientId?: string;
          adviceText?: string;
          recommendRepeatScreening?: boolean;
          recommendPhcAttendance?: boolean;
          sendToAshaInbox?: boolean;
          actorName?: string;
        };
        const patientId = assertUuid(String(body.patientId ?? ""), "patientId");
        const created = await deps.db.withAuthorizedTransaction(actor, async (tx) => {
          const pRes = await tx.query<{
            full_name: string;
            village_id: string;
            village_name: string;
          }>(
            `SELECT hm.full_name, hm.village_id, COALESCE(v.name, 'Assigned Village') AS village_name
             FROM household_members hm
             LEFT JOIN villages v ON v.id = hm.village_id
             WHERE hm.id = $1 LIMIT 1`,
            [patientId]
          );
          const patientRow = pRes.rows[0];
          const villageId = patientRow?.village_id ?? actor.assignedVillageIds[0];
          const visitAshaRes = await tx.query<{ id: string; full_name: string }>(
            `SELECT hv.asha_worker_id AS id, COALESCE(u.full_name, 'Assigned ASHA') AS full_name
             FROM health_visits hv
             LEFT JOIN users u ON u.id = hv.asha_worker_id
             WHERE hv.patient_id = $1
             ORDER BY hv.recorded_at DESC
             LIMIT 1`,
            [patientId]
          );
          const phcAshaRes =
            !visitAshaRes.rows[0] && villageId
              ? await tx.query<{ id: string; full_name: string }>(
                  `SELECT awp.user_id AS id, COALESCE(u.full_name, awp.worker_code, 'Assigned ASHA') AS full_name
                   FROM asha_worker_profiles awp
                   JOIN villages v ON v.phc_id = awp.primary_phc_id
                   LEFT JOIN users u ON u.id = awp.user_id
                   WHERE v.id = $1
                   LIMIT 1`,
                  [villageId]
                )
              : { rows: [] };
          const targetAshaId = visitAshaRes.rows[0]?.id ?? phcAshaRes.rows[0]?.id ?? actor.userId;
          const targetAshaName =
            visitAshaRes.rows[0]?.full_name ?? phcAshaRes.rows[0]?.full_name ?? "Assigned ASHA";
          const ins = await tx.query<{ id: string; delivery_status: string; created_at: string }>(
            `INSERT INTO doctor_advice (
               patient_id, doctor_user_id, target_asha_user_id,
               advice_text, recommend_repeat_screening, recommend_phc_attendance, send_to_asha_inbox,
               is_synthetic
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, true)
             RETURNING id, delivery_status, created_at`,
            [
              patientId,
              actor.userId,
              targetAshaId,
              body.adviceText ?? "Follow up",
              Boolean(body.recommendRepeatScreening),
              Boolean(body.recommendPhcAttendance),
              Boolean(body.sendToAshaInbox ?? true),
            ]
          );
          const row = ins.rows[0]!;
          return {
            id: row.id,
            patientId,
            patientName: patientRow?.full_name ?? "Patient Record",
            villageName: patientRow?.village_name ?? "Assigned Village",
            targetAshaName,
            adviceText: body.adviceText ?? "Follow up",
            recommendRepeatScreening: Boolean(body.recommendRepeatScreening),
            recommendPhcAttendance: Boolean(body.recommendPhcAttendance),
            sendToAshaInbox: Boolean(body.sendToAshaInbox ?? true),
            deliveryStatus: row.delivery_status,
            authorName: body.actorName ?? "PHC Medical Officer",
            createdAtUtc: row.created_at,
          };
        });
        await invalidatePortalCaches(scopeFor(actor));
        sendSuccess(req, res, created, 201);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/portal/supervisor/response-tasks",
    deps.requireRoles(["SUPERVISOR", "SYSTEM_ADMIN"], "portal create response task"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const body = (req.body ?? {}) as {
          villageId?: string;
          taskType?: string;
          title?: string;
          description?: string;
          ownerName?: string;
          priority?: string;
          deadlineDate?: string;
        };
        const villageId = assertUuid(String(body.villageId ?? ""), "villageId");
        const created = await deps.db.withAuthorizedTransaction(actor, async (tx) => {
          const ins = await tx.query<{ id: string; created_at: string }>(
            `INSERT INTO response_tasks (
               village_id, task_type, title, description, priority, due_at, created_by, status
             )
             VALUES ($1, $2::response_task_type, $3, $4, $5::priority_level, $6::timestamptz, $7, 'ASSIGNED')
             RETURNING id, created_at`,
            [
              villageId,
              body.taskType ?? "CUSTOM_TASK",
              body.title ?? "Operational Task",
              body.description ?? "",
              body.priority ?? "MEDIUM",
              `${body.deadlineDate ?? new Date().toISOString().slice(0, 10)}T18:00:00Z`,
              actor.userId,
            ]
          );
          const row = ins.rows[0]!;
          return {
            id: row.id,
            villageId,
            villageName: "Assigned Village",
            taskType: body.taskType ?? "CUSTOM_TASK",
            title: body.title ?? "Operational Task",
            description: body.description ?? "",
            ownerName: body.ownerName ?? "Field Team",
            priority: body.priority ?? "MEDIUM",
            deadlineDate: body.deadlineDate ?? new Date().toISOString().slice(0, 10),
            status: "ASSIGNED",
            createdAtUtc: row.created_at,
          };
        });
        await invalidatePortalCaches(scopeFor(actor));
        sendSuccess(req, res, created, 201);
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    "/portal/supervisor/response-tasks/:taskId/status",
    deps.requireRoles(["SUPERVISOR", "SYSTEM_ADMIN"], "portal transition response task"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const taskId = assertUuid(String(req.params.taskId ?? ""), "taskId");
        const body = (req.body ?? {}) as { nextStatus?: string; completionNotes?: string };
        const updated = await deps.db.withAuthorizedTransaction(actor, async (tx) => {
          const resRow = await tx.query<{
            id: string;
            village_id: string;
            task_type: string;
            title: string;
            description: string;
            priority: string;
            status: string;
            due_at: string;
            created_at: string;
          }>(
            `UPDATE response_tasks
             SET status = $2::response_task_status, updated_at = NOW()
             WHERE id = $1
             RETURNING id, village_id, task_type, title, description, priority, status, due_at, created_at`,
            [taskId, body.nextStatus ?? "IN_PROGRESS"]
          );
          const r = resRow.rows[0];
          if (!r) throw new NotFoundError("Response task not found.");
          return {
            id: r.id,
            villageId: r.village_id,
            villageName: "Assigned Village",
            taskType: r.task_type,
            title: r.title,
            description: r.description,
            ownerName: "Field Team",
            priority: r.priority,
            deadlineDate: String(r.due_at).slice(0, 10),
            status: r.status,
            completionNotes: body.completionNotes,
            createdAtUtc: r.created_at,
          };
        });
        await invalidatePortalCaches(scopeFor(actor));
        sendSuccess(req, res, updated);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/portal/supervisor/advisories",
    deps.requireRoles(["SUPERVISOR", "SYSTEM_ADMIN"], "portal publish advisory"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const body = (req.body ?? {}) as {
          title?: string;
          messageBody?: string;
          targetVillageName?: string;
          priority?: string;
          expiresAtUtc?: string;
          actorName?: string;
        };
        const created = await deps.db.withAuthorizedTransaction(actor, async (tx) => {
          const ins = await tx.query<{ id: string; published_at: string }>(
            `INSERT INTO advisories (
               title, message_body, priority, expires_at, published_by, is_active
             )
             VALUES ($1, $2, $3::priority_level, $4::timestamptz, $5, true)
             RETURNING id, published_at`,
            [
              body.title ?? "Operational Advisory",
              body.messageBody ?? "",
              body.priority ?? "MEDIUM",
              body.expiresAtUtc ?? new Date(Date.now() + 7 * 86400_000).toISOString(),
              actor.userId,
            ]
          );
          const row = ins.rows[0]!;
          const targetVillage = (body.targetVillageName ?? "").trim();
          const hasSpecificVillage =
            targetVillage.length > 0 && targetVillage.toLowerCase() !== "all block villages";

          if (hasSpecificVillage) {
            await tx.query(
              `INSERT INTO advisory_targets (advisory_id, target_type, target_entity_id)
               SELECT $1::uuid, 'VILLAGE', v.id
               FROM villages v
               WHERE LOWER(v.name) = LOWER($2)
               ON CONFLICT DO NOTHING`,
              [row.id, targetVillage]
            );
            await tx.query(
              `INSERT INTO advisory_delivery_status (advisory_id, recipient_user_id, delivery_state)
               SELECT DISTINCT $1::uuid, uva.user_id, 'PENDING_SYNC'
               FROM user_village_assignments uva
               JOIN villages v ON v.id = uva.village_id
               JOIN asha_worker_profiles awp ON awp.user_id = uva.user_id
               WHERE LOWER(v.name) = LOWER($2) AND uva.is_active = true
               ON CONFLICT DO NOTHING`,
              [row.id, targetVillage]
            );
          } else {
            await tx.query(
              `INSERT INTO advisory_delivery_status (advisory_id, recipient_user_id, delivery_state)
               SELECT DISTINCT $1::uuid, awp.user_id, 'PENDING_SYNC'
               FROM asha_worker_profiles awp
               JOIN users u ON u.id = awp.user_id
               WHERE u.status = 'ACTIVE'
               ON CONFLICT DO NOTHING`,
              [row.id]
            );
          }

          return {
            id: row.id,
            title: body.title ?? "Operational Advisory",
            messageBody: body.messageBody ?? "",
            targetVillageName: body.targetVillageName ?? "All Block Villages",
            priority: body.priority ?? "MEDIUM",
            expiresAtUtc: body.expiresAtUtc ?? new Date(Date.now() + 7 * 86400_000).toISOString(),
            deliveryState: "PUBLISHED",
            publishedBy: body.actorName ?? "Block Supervisor",
            publishedAtUtc: row.published_at,
          };
        });
        await invalidatePortalCaches(scopeFor(actor));
        sendSuccess(req, res, created, 201);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/portal/supervisor/asha-workers",
    deps.requireRoles(["SUPERVISOR", "SYSTEM_ADMIN"], "portal create ASHA worker"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const body = (req.body ?? {}) as { fullName?: string; workerCode?: string; villageId?: string };
        const villageId = assertUuid(String(body.villageId ?? ""), "villageId");
        const created = await deps.db.withAuthorizedTransaction(actor, async (tx) => {
          const vRes = await tx.query<{ phc_id: string; name: string }>(
            `SELECT phc_id, name FROM villages WHERE id = $1 LIMIT 1`,
            [villageId]
          );
          const primaryPhcId = vRes.rows[0]?.phc_id ?? actor.assignedPhcIds[0];
          const villageName = vRes.rows[0]?.name ?? "Assigned Village";
          const workerCode = (body.workerCode ?? `ASHA-${Date.now()}`).trim().toUpperCase();
          const username = workerCode.toLowerCase().replace(/[^a-z0-9_.-]/g, "-");
          const userRes = await tx.query<{ id: string }>(
            `INSERT INTO users (username, email, full_name, status)
             VALUES ($1, $2, $3, 'ACTIVE')
             RETURNING id`,
            [username, `${username}@swasthsetu.local`, (body.fullName ?? "ASHA Worker").trim()]
          );
          const userId = userRes.rows[0]!.id;
          await tx.query(
            `INSERT INTO asha_worker_profiles (user_id, worker_code, primary_phc_id)
             VALUES ($1, $2, $3)
             ON CONFLICT DO NOTHING`,
            [userId, workerCode, primaryPhcId]
          );
          return {
            id: userId,
            workerCode,
            fullName: (body.fullName ?? "ASHA Worker").trim(),
            villageId,
            villageName,
            visitsThisWeek: 0,
            householdCoveragePct: 0,
            highRiskFlagsCount: 0,
            lastSyncAtUtc: new Date().toISOString(),
            daysSinceLastSync: 0,
            pendingSyncCount: 0,
            accountStatus: "ACTIVE",
            syncWarning3PlusDays: false,
          };
        });
        await invalidatePortalCaches(scopeFor(actor));
        sendSuccess(req, res, created, 201);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/portal/supervisor/asha-workers/:workerId/toggle",
    deps.requireRoles(["SUPERVISOR", "SYSTEM_ADMIN"], "portal toggle ASHA status"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const workerId = assertUuid(String(req.params.workerId ?? ""), "workerId");
        const updated = await deps.db.withAuthorizedTransaction(actor, async (tx) => {
          const rowRes = await tx.query<{ id: string; full_name: string; username: string; status: string }>(
            `UPDATE users
             SET status = CASE WHEN status = 'ACTIVE' THEN 'INACTIVE'::account_status ELSE 'ACTIVE'::account_status END,
                 updated_at = NOW()
             WHERE id = $1
             RETURNING id, full_name, username, status::text`,
            [workerId]
          );
          const r = rowRes.rows[0];
          if (!r) throw new NotFoundError("ASHA worker not found.");
          return {
            id: r.id,
            workerCode: r.username.toUpperCase(),
            fullName: r.full_name,
            villageId: actor.assignedVillageIds[0] ?? "",
            villageName: "Assigned Village",
            visitsThisWeek: 0,
            householdCoveragePct: 0,
            highRiskFlagsCount: 0,
            lastSyncAtUtc: new Date().toISOString(),
            daysSinceLastSync: 0,
            pendingSyncCount: 0,
            accountStatus: r.status === "ACTIVE" ? "ACTIVE" : "INACTIVE",
            syncWarning3PlusDays: false,
          };
        });
        await invalidatePortalCaches(scopeFor(actor));
        sendSuccess(req, res, updated);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/portal/supervisor/doctor-assignments",
    deps.requireRoles(["SUPERVISOR", "SYSTEM_ADMIN"], "portal create doctor assignment"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const body = (req.body ?? {}) as {
          assignmentKind?: "VILLAGE_CAMP" | "INDIVIDUAL_EXCEPTION";
          villageId?: string;
          doctorName?: string;
          scheduledDate?: string;
          reason?: string;
          priority?: string;
          patientLabel?: string;
          cannotTravelJustification?: string;
        };
        const villageId = assertUuid(String(body.villageId ?? ""), "villageId");
        const created = await deps.db.withAuthorizedTransaction(actor, async (tx) => {
          const vRes = await tx.query<{ phc_id: string; name: string }>(
            `SELECT phc_id, name FROM villages WHERE id = $1 LIMIT 1`,
            [villageId]
          );
          const phcId = vRes.rows[0]?.phc_id ?? actor.assignedPhcIds[0];
          const villageName = vRes.rows[0]?.name ?? "Assigned Village";
          const scheduledDate = body.scheduledDate ?? new Date().toISOString().slice(0, 10);
          const reason = body.reason ?? "Village screening assignment";
          const priority =
            body.priority === "LOW" || body.priority === "HIGH" || body.priority === "URGENT"
              ? body.priority
              : "MEDIUM";
          const ins = await tx.query<{ id: string; created_at: string }>(
            `INSERT INTO doctor_village_assignments (
               village_id, phc_id, doctor_user_id, assigned_by, scheduled_start_at,
               assignment_reason, priority, status
             )
             VALUES ($1, $2, $3, $3, $4::timestamptz, $5, $6::priority_level, 'ASSIGNED'::assignment_status)
             RETURNING id, created_at`,
            [
              villageId,
              phcId,
              actor.userId,
              `${scheduledDate}T09:00:00Z`,
              reason,
              priority,
            ]
          );
          const row = ins.rows[0]!;
          return {
            id: row.id,
            assignmentKind: body.assignmentKind ?? "VILLAGE_CAMP",
            villageId,
            villageName,
            doctorName: body.doctorName ?? "Assigned PHC Doctor",
            scheduledDate,
            reason,
            priority,
            status: "ASSIGNED",
            patientLabel: body.patientLabel,
            cannotTravelJustification: body.cannotTravelJustification,
            createdBy: actor.roles[0] ?? "SUPERVISOR",
            createdAtUtc: row.created_at,
          };
        });
        await invalidatePortalCaches(scopeFor(actor));
        sendSuccess(req, res, created, 201);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    "/supervisor/villages/:villageId",
    deps.requireRoles(["SUPERVISOR", "DOCTOR", "SYSTEM_ADMIN"], "village detail summary"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const villageId = assertUuid(String(req.params.villageId ?? ""), "villageId");
        const detail = await withCachedRead(
          `portal:village-detail:${scopeFor(actor)}:${villageId}`,
          45,
          () =>
            deps.db.withAuthorizedTransaction(actor, async (tx) => {
              const vRes = await tx.query<{
                id: string;
                name: string;
                phc_name: string;
                estimated_population: number | null;
                asha_count: number | null;
                total_households: number | null;
                screened_households: number | null;
                visits_7d: number | null;
                green_count: number | null;
                amber_count: number | null;
                orange_count: number | null;
                red_count: number | null;
                last_data_at: string | null;
              }>(
                `WITH vm AS (
                   SELECT * FROM app_get_supervisor_village_metrics()
                 )
                 SELECT v.id, v.name, p.name AS phc_name, v.estimated_population,
                        COALESCE(vm.asha_count, 1) AS asha_count,
                        COALESCE(vm.total_households, 0) AS total_households,
                        COALESCE(vm.screened_households, 0) AS screened_households,
                        COALESCE(vm.visits_7d, 0) AS visits_7d,
                        COALESCE(vm.green_count, 0) AS green_count,
                        COALESCE(vm.amber_count, 0) AS amber_count,
                        COALESCE(vm.orange_count, 0) AS orange_count,
                        COALESCE(vm.red_count, 0) AS red_count,
                        vm.last_data_at::text
                 FROM villages v
                 JOIN phcs p ON p.id = v.phc_id
                 LEFT JOIN vm ON vm.village_id = v.id
                 WHERE v.id = $1 LIMIT 1`,
                [villageId]
              );
              const v = vRes.rows[0];
              if (!v) return null;
              const greenCount = Number(v.green_count ?? 0);
              const amberCount = Number(v.amber_count ?? 0);
              const orangeCount = Number(v.orange_count ?? 0);
              const redCount = Number(v.red_count ?? 0);
              const totalHouseholds = Number(v.total_households ?? 0);
              const screenedHouseholds = Number(v.screened_households ?? 0);
              const totalVisits7d = Number(v.visits_7d ?? 0);
              return {
                village: {
                  id: v.id,
                  name: v.name,
                  phcName: v.phc_name,
                  assignedDoctorName: "Assigned PHC Doctor",
                  ashaCount: Number(v.asha_count ?? 1),
                  totalHouseholds: Math.max(totalHouseholds, screenedHouseholds),
                  screenedHouseholds,
                  totalVisits7d,
                  greenCount,
                  amberCount,
                  orangeCount,
                  redCount,
                  status: redCount > 0 ? "CRITICAL" : orangeCount > 0 || amberCount > 0 ? "WARNING" : "NORMAL",
                  statusReason:
                    redCount > 0
                      ? `${redCount} urgent (RED) cases loaded from PostgreSQL`
                      : "Loaded from PostgreSQL",
                  lastDataAtUtc: v.last_data_at ?? new Date().toISOString(),
                  estimatedPopulation: v.estimated_population ?? 1000,
                },
                ashaWorkers: [],
                assignments: [],
                tasks: [],
              };
            })
        );
        sendSuccess(req, res, detail);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    "/supervisor/doctor-assignments",
    deps.requireRoles(["SUPERVISOR", "DOCTOR", "SYSTEM_ADMIN"], "doctor assignments list"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const rows = await withCachedRead(
          `portal:doctor-assignments:${scopeFor(actor)}`,
          45,
          () =>
            deps.db.withAuthorizedTransaction(actor, async (tx) => {
              const resRows = await tx.query<{
                id: string;
                village_id: string;
                village_name: string;
                doctor_name: string;
                scheduled_start_at: string;
                assignment_reason: string;
                priority: string;
                status: string;
                created_at: string;
              }>(
                `SELECT dva.id, dva.village_id,
                        COALESCE(v.name, 'Assigned Village') AS village_name,
                        COALESCE(u.full_name, 'Assigned PHC Doctor') AS doctor_name,
                        dva.scheduled_start_at::text,
                        COALESCE(dva.assignment_reason, 'Village screening visit') AS assignment_reason,
                        dva.priority::text,
                        dva.status::text,
                        dva.created_at::text
                 FROM doctor_village_assignments dva
                 LEFT JOIN villages v ON v.id = dva.village_id
                 LEFT JOIN users u ON u.id = dva.doctor_user_id
                 ORDER BY dva.created_at DESC
                 LIMIT 25`
              );
              return resRows.rows.map((r) => ({
                id: r.id,
                assignmentKind: "VILLAGE_CAMP",
                villageId: r.village_id,
                villageName: r.village_name,
                doctorName: r.doctor_name,
                scheduledDate: r.scheduled_start_at.slice(0, 10),
                reason: r.assignment_reason,
                priority: r.priority,
                status: r.status,
                createdBy: "Block Supervisor",
                createdAtUtc: r.created_at,
              }));
            })
        );
        sendSuccess(req, res, rows);
      } catch (err) {
        next(err);
      }
    }
  );

  router.put(
    "/supervisor/escalation-threshold",
    deps.requireRoles(["SUPERVISOR", "SYSTEM_ADMIN"], "update escalation threshold"),
    async (req, res, next) => {
      try {
        const hours = Number((req.body as { hours?: unknown })?.hours);
        if (!Number.isFinite(hours) || hours < 1 || hours > 168) {
          throw new ValidationError("Escalation window must be between 1 and 168 hours.");
        }
        sendSuccess(req, res, Math.round(hours));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/analytics/outbreak-insights/:insightId/review",
    deps.requireRoles(["DOCTOR", "SYSTEM_ADMIN"], "outbreak verification"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const insightId = assertUuid(String(req.params.insightId ?? ""), "insightId");
        const decision =
          (req.body as { decision?: string })?.decision === "CONFIRMED_OUTBREAK"
            ? "CONFIRMED_OUTBREAK"
            : "FALSE_ALARM";
        const updated = await deps.db.withAuthorizedTransaction(actor, async (tx) => {
          const rowRes = await tx.query<{ id: string; village_id: string; symptom_category: string }>(
            `UPDATE outbreak_analyses
             SET verification_status = $2, reviewed_by = $3, reviewed_at = NOW()
             WHERE id = $1
             RETURNING id, village_id, symptom_category`,
            [insightId, decision, actor.userId]
          );
          const row = rowRes.rows[0];
          if (!row) throw new NotFoundError("Outbreak insight not found.");
          return {
            id: row.id,
            villageId: row.village_id,
            villageName: "Assigned Village",
            syndromeCategory: row.symptom_category,
            periodLabel: "Recent Screening Window",
            recentCount: 0,
            baselineCount: 0,
            populationDenominator: null,
            attackRatePer1000: null,
            reasonText: `Verified as ${decision}`,
            status: decision,
            aiSupportLabel: "Screening insight; clinical verification required.",
            reviewedBy: actor.roles[0] ?? "DOCTOR",
            reviewedAtUtc: new Date().toISOString(),
          };
        });
        await invalidatePortalCaches(scopeFor(actor));
        sendSuccess(req, res, updated);
      } catch (err) {
        next(err);
      }
    }
  );

  // Maternal & Child watchlist for HttpPortalService
  router.get(
    "/patients/watchlist",
    deps.requireRoles(["DOCTOR", "SYSTEM_ADMIN"], "maternal and child watchlist"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const rows = await deps.db.withAuthorizedTransaction(actor, async (tx) => {
          const result = await tx.query<{
            id: string;
            full_name: string;
            approx_age_years: number | null;
            gender: string;
            pregnancy_status: string;
            gestation_weeks: number | null;
            village_id: string;
            village_name: string;
          }>(
            `SELECT hm.id, hm.full_name, hm.approx_age_years, hm.gender,
                    hm.pregnancy_status, hm.gestation_weeks, hm.village_id,
                    COALESCE(v.name, 'Assigned Village') AS village_name
             FROM household_members hm
             LEFT JOIN villages v ON v.id = hm.village_id
             WHERE hm.pregnancy_status <> 'NONE' OR COALESCE(hm.approx_age_years, 99) < 5
             ORDER BY hm.created_at DESC
             LIMIT 25`
          );
          return result.rows.map((m) => ({
            id: m.id,
            fullName: m.full_name,
            ageSummary:
              m.pregnancy_status !== "NONE"
                ? `${m.approx_age_years ?? 24}y (${m.pregnancy_status})`
                : `${m.approx_age_years ?? 0}y`,
            ageYears: m.approx_age_years ?? 0,
            gender: m.gender === "MALE" ? "MALE" : "FEMALE",
            householdLabel: "Authorized Household",
            villageId: m.village_id,
            villageName: m.village_name,
            phcName: "Assigned PHC",
            assignedAshaName: "Assigned ASHA",
            categories: [m.pregnancy_status !== "NONE" ? "PREGNANT" : "CHILD_UNDER_5"],
            pregnancyStatus: m.pregnancy_status ?? "NONE",
            gestationWeeks: m.gestation_weeks ?? undefined,
            latestRiskLevel: "NORMAL",
            latestScreeningRiskLevel: "GREEN",
            latestReasons: [],
            latestVitalsSummary: "Loaded from PostgreSQL",
            latestVisitAtUtc: new Date().toISOString(),
            referralStatus: "NEW",
            isNewSyncAlert: false,
            followUpDueAtUtc: null,
            isSyntheticDemo: true,
          }));
        });
        sendSuccess(req, res, rows);
      } catch (err) {
        next(err);
      }
    }
  );

  // Patient clinical profile summary for HttpPortalService
  router.get(
    "/patients/:patientId",
    deps.requireRoles(["DOCTOR", "SYSTEM_ADMIN"], "patient clinical portal profile"),
    async (req, res, next) => {
      try {
        const actor = req.actor!;
        const patientId = assertUuid(String(req.params.patientId ?? ""), "patientId");
        const detail = await deps.db.withAuthorizedTransaction(actor, async (tx) => {
          const memberRes = await tx.query<{
            id: string;
            full_name: string;
            approx_age_years: number | null;
            gender: string;
            pregnancy_status: string;
            gestation_weeks: number | null;
            village_id: string;
            village_name: string | null;
            phc_name: string | null;
            household_label: string | null;
          }>(
            `SELECT hm.id, hm.full_name, hm.approx_age_years, hm.gender,
                    hm.pregnancy_status, hm.gestation_weeks, hm.village_id,
                    v.name AS village_name, p.name AS phc_name,
                    hh.household_label
             FROM household_members hm
             LEFT JOIN households hh ON hh.id = hm.household_id
             LEFT JOIN villages v ON v.id = hm.village_id
             LEFT JOIN phcs p ON p.id = v.phc_id
             WHERE hm.id = $1 LIMIT 1`,
            [patientId]
          );
          const m = memberRes.rows[0];
          if (!m) {
            throw new NotFoundError("Patient not found.");
          }

          const visitsRes = await tx.query<{
            visit_id: string;
            recorded_at: string;
            origin_mode: "OFFLINE" | "ONLINE";
            primary_category_code: string;
            asha_name: string | null;
            risk_category: string | null;
            screening_risk_level: string | null;
            rule_version: string | null;
            recent_activity: string | null;
            recent_heat_exposure: string | null;
            resting_before_measurement: boolean | null;
            measurement_quality: string | null;
            reasons: Array<{ reason_code: string; reason_text: string }> | null;
            vitals: Array<{
              type: string;
              value: number;
              unit: string;
              measuredAtUtc: string;
              isRepeat: boolean;
            }> | null;
            symptoms: string[] | null;
          }>(
            `SELECT hv.id AS visit_id,
                    hv.recorded_at,
                    hv.origin_mode,
                    hv.primary_category_code,
                    u_asha.full_name AS asha_name,
                    re.risk_category::text AS risk_category,
                    re.screening_risk_level::text AS screening_risk_level,
                    re.rule_version,
                    vac.recent_activity,
                    vac.recent_heat_exposure,
                    vac.resting_before_measurement,
                    vac.measurement_quality,
                    COALESCE(
                      (SELECT json_agg(json_build_object(
                         'reason_code', rer.reason_code,
                         'reason_text', rer.reason_text
                       ))
                       FROM risk_evaluation_reasons rer
                       JOIN risk_evaluations re2 ON re2.id = rer.risk_evaluation_id
                       WHERE re2.visit_id = hv.id),
                      '[]'::json
                    ) AS reasons,
                    COALESCE(
                      (SELECT json_agg(json_build_object(
                         'type', vv.measurement_type,
                         'value', vv.numeric_value::float8,
                         'unit', vv.unit,
                         'measuredAtUtc', vv.measured_at,
                         'isRepeat', vv.is_repeat_measurement
                       ) ORDER BY vv.measured_at ASC)
                       FROM visit_vitals vv
                       WHERE vv.visit_id = hv.id),
                      '[]'::json
                    ) AS vitals,
                    COALESCE(
                      (SELECT json_agg(vs.symptom_label)
                       FROM visit_symptoms vs
                       WHERE vs.visit_id = hv.id),
                      '[]'::json
                    ) AS symptoms
             FROM health_visits hv
             LEFT JOIN users u_asha ON u_asha.id = hv.asha_worker_id
             LEFT JOIN risk_evaluations re ON re.visit_id = hv.id
             LEFT JOIN visit_activity_contexts vac ON vac.visit_id = hv.id
             WHERE hv.patient_id = $1
             ORDER BY hv.recorded_at DESC
             LIMIT 25`,
            [patientId]
          );

          const refsRes = await tx.query<{
            id: string;
            severity: string;
            referral_reasons: string[] | null;
            status: string;
            destination_facility: string | null;
            created_at: string;
            updated_at: string;
          }>(
            `SELECT id, severity, referral_reasons, status, destination_facility, created_at, updated_at
             FROM referrals
             WHERE patient_id = $1
             ORDER BY created_at DESC
             LIMIT 20`,
            [patientId]
          );

          const adviceRes = await tx.query<{
            id: string;
            advice_text: string;
            recommend_repeat_screening: boolean;
            recommend_phc_attendance: boolean;
            send_to_asha_inbox: boolean;
            delivery_status: string;
            target_asha_name: string | null;
            author_name: string | null;
            created_at: string;
          }>(
            `SELECT da.id, da.advice_text, da.recommend_repeat_screening,
                    da.recommend_phc_attendance, da.send_to_asha_inbox, da.delivery_status,
                    u_asha.full_name AS target_asha_name,
                    u_doc.full_name AS author_name,
                    da.created_at
             FROM doctor_advice da
             LEFT JOIN users u_asha ON u_asha.id = da.target_asha_user_id
             LEFT JOIN users u_doc ON u_doc.id = da.doctor_user_id
             WHERE da.patient_id = $1
             ORDER BY da.created_at DESC
             LIMIT 20`,
            [patientId]
          );

          const latestVisit = visitsRes.rows[0];
          const latestScreening = normalizeScreeningLevel(
            latestVisit?.screening_risk_level ?? latestVisit?.risk_category
          );
          const latestReasons =
            latestVisit?.reasons && latestVisit.reasons.length > 0
              ? latestVisit.reasons.map((r) => r.reason_text)
              : ["Loaded from PostgreSQL"];
          const latestRef = refsRes.rows[0];
          const categories: string[] = [];
          if (m.pregnancy_status && m.pregnancy_status !== "NONE") categories.push("PREGNANT");
          if (typeof m.approx_age_years === "number" && m.approx_age_years < 5) categories.push("CHILD_UNDER_5");
          if (typeof m.approx_age_years === "number" && m.approx_age_years >= 60) categories.push("ELDERLY");
          if (categories.length === 0) categories.push("GENERAL");

          return {
            patient: {
              id: m.id,
              fullName: m.full_name,
              ageSummary:
                typeof m.approx_age_years === "number" ? `${m.approx_age_years}y` : "Recorded",
              ageYears: m.approx_age_years ?? 0,
              gender: m.gender === "MALE" ? "MALE" : m.gender === "OTHER" ? "OTHER" : "FEMALE",
              householdLabel: m.household_label ?? "Authorized Household",
              villageId: m.village_id,
              villageName: m.village_name ?? "Assigned Village",
              phcName: m.phc_name ?? "Assigned PHC",
              assignedAshaName: latestVisit?.asha_name ?? "Assigned ASHA",
              categories,
              pregnancyStatus: m.pregnancy_status ?? "NONE",
              gestationWeeks: m.gestation_weeks ?? undefined,
              latestRiskLevel: mapScreeningToLegacyRisk(latestScreening),
              latestScreeningRiskLevel: latestScreening,
              latestReasons,
              latestVitalsSummary: formatVitalsSummaryFromRows(latestVisit?.vitals),
              latestVisitAtUtc: latestVisit?.recorded_at ?? new Date().toISOString(),
              referralStatus: latestRef?.status ?? "NEW",
              isNewSyncAlert:
                (latestScreening === "RED" || latestScreening === "ORANGE") &&
                (latestRef?.status ?? "NEW") === "NEW",
              followUpDueAtUtc: null,
              isSyntheticDemo: true,
            },
            visits: visitsRes.rows.map((v) => {
              const sLevel = normalizeScreeningLevel(v.screening_risk_level ?? v.risk_category);
              const reasonList = v.reasons ?? [];
              return {
                id: v.visit_id,
                patientId: m.id,
                recordedAtUtc: v.recorded_at,
                originMode: v.origin_mode,
                syncStatus: "SYNCED",
                ashaWorkerName: v.asha_name ?? "Assigned ASHA",
                primaryCategory: v.primary_category_code ?? "GENERAL",
                riskLevel: mapScreeningToLegacyRisk(sLevel),
                screeningRiskLevel: sLevel,
                ruleVersion: v.rule_version ?? "placeholder-dev-v0",
                ruleIds: reasonList.map((r) => r.reason_code),
                riskReasons: reasonList.map((r) => r.reason_text),
                requiredNextAction:
                  sLevel === "RED"
                    ? "Urgent PHC clinical evaluation and stabilization"
                    : sLevel === "ORANGE"
                      ? "Prompt PHC medical officer review"
                      : sLevel === "AMBER"
                        ? "Recheck vitals after rest and monitor"
                        : "Continue routine scheduled follow-up",
                vitals: v.vitals ?? [],
                symptoms: v.symptoms ?? [],
                activityContext: {
                  recentActivity: v.recent_activity ?? "RESTING",
                  recentHeatExposure: v.recent_heat_exposure ?? "NONE",
                  restingBeforeMeasurement: v.resting_before_measurement ?? true,
                  measurementQuality: v.measurement_quality ?? "GOOD",
                  interpretationText:
                    v.resting_before_measurement === false
                      ? "Recorded without prior seated rest; consider repeat reading if clinically safe."
                      : "Measured in calm resting state.",
                },
              };
            }),
            referrals: refsRes.rows.map((r) => ({
              id: r.id,
              patientId: m.id,
              patientName: m.full_name,
              villageId: m.village_id,
              villageName: m.village_name ?? "Assigned Village",
              severity: r.severity === "CRITICAL" ? "RED" : "ORANGE",
              reasons:
                Array.isArray(r.referral_reasons) && r.referral_reasons.length > 0
                  ? r.referral_reasons
                  : latestReasons,
              status: r.status,
              destinationFacility: r.destination_facility,
              notes: null,
              assignedDoctorName: "Assigned PHC Doctor",
              createdAtUtc: r.created_at,
              updatedAtUtc: r.updated_at,
            })),
            adviceHistory: adviceRes.rows.map((a) => ({
              id: a.id,
              patientId: m.id,
              patientName: m.full_name,
              villageName: m.village_name ?? "Assigned Village",
              targetAshaName: a.target_asha_name ?? "Assigned ASHA",
              adviceText: a.advice_text,
              recommendRepeatScreening: a.recommend_repeat_screening,
              recommendPhcAttendance: a.recommend_phc_attendance,
              sendToAshaInbox: a.send_to_asha_inbox,
              deliveryStatus:
                a.delivery_status === "READ_BY_ASHA"
                  ? "READ_BY_ASHA"
                  : a.delivery_status === "SYNCED_TO_DEVICE"
                    ? "DELIVERED"
                    : "QUEUED_FOR_SYNC",
              authorName: a.author_name ?? "PHC Medical Officer",
              createdAtUtc: a.created_at,
            })),
          };
        });
        sendSuccess(req, res, detail);
      } catch (err) {
        if (err instanceof NotFoundError || err instanceof ValidationError) {
          next(err);
          return;
        }
        next(err);
      }
    }
  );

  return router;
}
