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

/**
 * Web Portal API routes powering Doctor and Supervisor dashboards via HttpPortalService.
 * Uses PostgreSQL as authoritative store and optional Redis caching for dashboard summaries.
 */
export function createPortalRouter(deps: {
  db: DbTransactionManager;
  cache: RedisCacheService;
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

  const l1Cache = new Map<string, { value: unknown; expiresAtMs: number }>();

  const withCachedRead = async <T>(
    key: string,
    ttlSeconds: number,
    loader: () => Promise<T>
  ): Promise<T> => {
    const l1Hit = l1Cache.get(key);
    if (l1Hit && l1Hit.expiresAtMs > Date.now()) {
      return l1Hit.value as T;
    }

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
  };

  const invalidatePortalCaches = async (scopeKey: string): Promise<void> => {
    l1Cache.clear();
    const dateKey = new Date().toISOString().slice(0, 10);
    const keys = [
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
    await Promise.allSettled(keys.map((k) => deps.cache.delete(k)));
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
                  village_id: string;
                  village_name: string;
                  screening_risk_level: string;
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
                 crit AS (
                   SELECT DISTINCT ON (hv.patient_id)
                          hv.patient_id, hm.full_name, hv.village_id, v.name AS village_name,
                          re.screening_risk_level::text AS screening_risk_level, hv.recorded_at
                   FROM health_visits hv
                   JOIN household_members hm ON hm.id = hv.patient_id
                   JOIN villages v ON v.id = hv.village_id
                   JOIN risk_evaluations re ON re.visit_id = hv.id
                   WHERE re.screening_risk_level IN ('RED', 'ORANGE')
                   ORDER BY hv.patient_id, hv.recorded_at DESC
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
                  criticalCount: criticalCases.filter((r) => r.screening_risk_level === "RED")
                    .length,
                  awaitingReviewCount: referralCounts.NEW ?? 0,
                  referredCount: referralCounts.REFERRED ?? 0,
                  followUpDueCount: 0,
                },
                recentCriticalCases: criticalCases.map((r) => ({
                  id: r.patient_id,
                  fullName: r.full_name,
                  ageSummary: "Recorded",
                  ageYears: 0,
                  gender: "FEMALE",
                  householdLabel: "Protected",
                  villageId: r.village_id,
                  villageName: r.village_name,
                  phcName: "Assigned PHC",
                  assignedAshaName: "Assigned ASHA",
                  categories: ["GENERAL"],
                  pregnancyStatus: "NONE",
                  latestRiskLevel: r.screening_risk_level === "RED" ? "CRITICAL" : "WARNING",
                  latestScreeningRiskLevel: r.screening_risk_level,
                  latestReasons: ["Rule-evaluated high-risk alert"],
                  latestVitalsSummary: "Inspect detail view",
                  latestVisitAtUtc: r.recorded_at,
                  referralStatus: "NEW",
                  isNewSyncAlert: true,
                  followUpDueAtUtc: null,
                  isSyntheticDemo: true,
                })),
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
                villages: Array<{
                  id: string;
                  name: string;
                  phc_name: string;
                  estimated_population: number | null;
                }>;
              }>(
                `WITH vlist AS (
                   SELECT v.id, v.name, p.name AS phc_name, v.estimated_population
                   FROM villages v
                   JOIN phcs p ON p.id = v.phc_id
                   WHERE v.status = 'ACTIVE'
                   ORDER BY v.name ASC
                 )
                 SELECT
                   (SELECT COUNT(*)::int FROM health_visits WHERE recorded_at >= NOW() - INTERVAL '7 days') AS visits_7d,
                   (SELECT COUNT(*)::int FROM response_tasks WHERE status IN ('NEW', 'ASSIGNED', 'IN_PROGRESS')) AS open_tasks,
                   (SELECT COUNT(*)::int FROM asha_worker_profiles) AS asha_count,
                   COALESCE((SELECT json_agg(vlist) FROM vlist), '[]'::json) AS villages`
              );
              const row = singleRes.rows[0];
              const villages = row?.villages ?? [];

              return {
                dataSourceMode: "api",
                escalationThresholdHours: 24,
                kpis: {
                  villagesCount: villages.length,
                  visitsThisWeek: row?.visits_7d ?? 0,
                  highRiskCount: 0,
                  activeAlertsCount: 0,
                  unsyncedDevicesCount: 0,
                  activeAshaCount: row?.asha_count ?? 0,
                  householdCoveragePct: 0,
                  pendingResponseTasksCount: row?.open_tasks ?? 0,
                },
                villages: villages.map((v) => ({
                  id: v.id,
                  name: v.name,
                  phcName: v.phc_name,
                  assignedDoctorName: "Assigned PHC Doctor",
                  ashaCount: 1,
                  totalHouseholds: 1,
                  screenedHouseholds: 0,
                  totalVisits7d: 0,
                  greenCount: 0,
                  amberCount: 0,
                  orangeCount: 0,
                  redCount: 0,
                  status: "NORMAL",
                  statusReason: "Live PostgreSQL village operational summary",
                  lastDataAtUtc: new Date().toISOString(),
                  estimatedPopulation: v.estimated_population ?? 1000,
                })),
                escalations: [],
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
              }>(
                `SELECT u.id, COALESCE(a.worker_code, u.username) AS worker_code, u.full_name, u.status
                 FROM users u
                 LEFT JOIN asha_worker_profiles a ON a.user_id = u.id
                 ORDER BY u.full_name ASC
                 LIMIT $1`,
                [pageSize]
              );
              return result.rows.map((r) => ({
                id: r.id,
                workerCode: r.worker_code,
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
            village_id: string;
            severity: string;
            status: string;
            destination_facility: string | null;
            created_at: string;
            updated_at: string;
          }>(
            `SELECT id, patient_id, village_id, severity, status, destination_facility, created_at, updated_at
             FROM referrals
             ORDER BY created_at DESC
             LIMIT $1`,
            [pageSize]
          );
          return result.rows.map((r) => ({
            id: r.id,
            patientId: r.patient_id,
            patientName: "Patient Record",
            villageId: r.village_id,
            villageName: "Assigned Village",
            severity: r.severity === "CRITICAL" ? "RED" : "ORANGE",
            reasons: ["Clinical review item from PostgreSQL"],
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
            advice_text: string;
            recommend_repeat_screening: boolean;
            recommend_phc_attendance: boolean;
            send_to_asha_inbox: boolean;
            delivery_status: string;
            created_at: string;
          }>(
            `SELECT id, patient_id, advice_text, recommend_repeat_screening,
                    recommend_phc_attendance, send_to_asha_inbox, delivery_status, created_at
             FROM doctor_advice
             ORDER BY created_at DESC
             LIMIT $1`,
            [pageSize]
          );
          return result.rows.map((r) => ({
            id: r.id,
            patientId: r.patient_id,
            patientName: "Patient Record",
            villageName: "Assigned Village",
            targetAshaName: "Assigned ASHA",
            adviceText: r.advice_text,
            recommendRepeatScreening: r.recommend_repeat_screening,
            recommendPhcAttendance: r.recommend_phc_attendance,
            sendToAshaInbox: r.send_to_asha_inbox,
            deliveryStatus: r.delivery_status,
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

        const rows = await deps.db.withAuthorizedTransaction(actor, async (tx) => {
          const result = await tx.query<{
            id: string;
            full_name: string;
            approx_age_years: number | null;
            gender: string;
            pregnancy_status: string;
            village_id: string;
            village_name: string;
          }>(
            `SELECT hm.id, hm.full_name, hm.approx_age_years, hm.gender,
                    hm.pregnancy_status, hm.village_id, v.name AS village_name
             FROM household_members hm
             JOIN villages v ON v.id = hm.village_id
             WHERE ($1::uuid IS NULL OR hm.village_id = $1::uuid)
               AND ($2::text IS NULL OR hm.full_name ILIKE $2)
               AND (
                 $3::text IS NULL
                 OR ($3 = 'PREGNANT' AND hm.pregnancy_status <> 'NONE')
                 OR ($3 = 'CHILD_UNDER_5' AND COALESCE(hm.approx_age_years, 99) < 5)
                 OR ($3 = 'ELDERLY' AND COALESCE(hm.approx_age_years, 0) >= 60)
                 OR $3 NOT IN ('PREGNANT', 'CHILD_UNDER_5', 'ELDERLY')
               )
             ORDER BY hm.created_at DESC
             LIMIT 50`,
            [villageIdParam, searchParam, categoryParam]
          );
          return result.rows.map((r) => ({
            id: r.id,
            fullName: r.full_name,
            ageSummary: r.approx_age_years !== null ? `${r.approx_age_years}y` : "Recorded",
            ageYears: r.approx_age_years ?? 0,
            gender: r.gender === "MALE" ? "MALE" : "FEMALE",
            householdLabel: "Authorized Household",
            villageId: r.village_id,
            villageName: r.village_name,
            phcName: "Assigned PHC",
            assignedAshaName: "Assigned ASHA",
            categories: ["GENERAL"],
            pregnancyStatus: r.pregnancy_status ?? "NONE",
            latestRiskLevel: "NORMAL",
            latestScreeningRiskLevel: "GREEN",
            latestReasons: ["Synced from PostgreSQL"],
            latestVitalsSummary: "Available in clinical record",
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
              }>(
                `SELECT v.id, v.name, p.name AS phc_name, v.estimated_population
                 FROM villages v JOIN phcs p ON p.id = v.phc_id
                 WHERE v.status = 'ACTIVE'
                 ORDER BY v.name ASC`
              );
              return result.rows.map((v) => ({
                id: v.id,
                name: v.name,
                phcName: v.phc_name,
                assignedDoctorName: "Assigned PHC Doctor",
                ashaCount: 1,
                totalHouseholds: 1,
                screenedHouseholds: 0,
                totalVisits7d: 0,
                greenCount: 0,
                amberCount: 0,
                orangeCount: 0,
                redCount: 0,
                status: "NORMAL",
                statusReason: "Active village in PostgreSQL",
                lastDataAtUtc: new Date().toISOString(),
                estimatedPopulation: v.estimated_population ?? 1000,
              }));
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
          const ashaRes = villageId
            ? await tx.query<{ id: string; full_name: string }>(
                `SELECT u.id, u.full_name
                 FROM user_village_assignments uva
                 JOIN users u ON u.id = uva.user_id
                 JOIN asha_worker_profiles awp ON awp.user_id = u.id
                 WHERE uva.village_id = $1 AND uva.is_active = true
                 LIMIT 1`,
                [villageId]
              )
            : { rows: [] };
          const targetAshaId = ashaRes.rows[0]?.id ?? actor.userId;
          const targetAshaName = ashaRes.rows[0]?.full_name ?? "Assigned ASHA";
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
              const vRes = await tx.query<{ id: string; name: string; phc_name: string; estimated_population: number | null }>(
                `SELECT v.id, v.name, p.name AS phc_name, v.estimated_population
                 FROM villages v JOIN phcs p ON p.id = v.phc_id WHERE v.id = $1 LIMIT 1`,
                [villageId]
              );
              const v = vRes.rows[0];
              if (!v) return null;
              return {
                village: {
                  id: v.id,
                  name: v.name,
                  phcName: v.phc_name,
                  assignedDoctorName: "Assigned PHC Doctor",
                  ashaCount: 1,
                  totalHouseholds: 1,
                  screenedHouseholds: 0,
                  totalVisits7d: 0,
                  greenCount: 0,
                  amberCount: 0,
                  orangeCount: 0,
                  redCount: 0,
                  status: "NORMAL",
                  statusReason: "Loaded from PostgreSQL",
                  lastDataAtUtc: new Date().toISOString(),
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
            gender: string;
            pregnancy_status: string;
            village_id: string;
          }>(
            `SELECT id, full_name, gender, pregnancy_status, village_id
             FROM household_members WHERE id = $1 LIMIT 1`,
            [patientId]
          );
          const m = memberRes.rows[0];
          if (!m) {
            throw new NotFoundError("Patient not found.");
          }
          return {
            patient: {
              id: m.id,
              fullName: m.full_name,
              ageSummary: "Recorded",
              ageYears: 0,
              gender: m.gender === "MALE" ? "MALE" : "FEMALE",
              householdLabel: "Authorized Household",
              villageId: m.village_id,
              villageName: "Assigned Village",
              phcName: "Assigned PHC",
              assignedAshaName: "Assigned ASHA",
              categories: ["GENERAL"],
              pregnancyStatus: m.pregnancy_status ?? "NONE",
              latestRiskLevel: "NORMAL",
              latestScreeningRiskLevel: "GREEN",
              latestReasons: [],
              latestVitalsSummary: "Loaded from PostgreSQL",
              latestVisitAtUtc: new Date().toISOString(),
              referralStatus: "NEW",
              isNewSyncAlert: false,
              followUpDueAtUtc: null,
              isSyntheticDemo: true,
            },
            visits: [],
            referrals: [],
            adviceHistory: [],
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
