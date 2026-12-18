import crypto from "node:crypto";
import {
  CacheKeys,
  DefaultCacheTtlSeconds,
  type ActorContext,
  type AuditRepository,
  type DbTransactionManager,
  type RedisCacheService,
} from "@swasthsetu/data-layer";

export interface ClusterAnalysisResponse {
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

export interface GeneratedAggregateReportResponse {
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

/**
 * Connects PostgreSQL aggregate clinical queries + Redis cache + Python FastAPI AI Analyzer & Report Maker.
 * Strictly sends only allowlisted de-identified counts to Python/Gemini and falls back deterministically
 * if the AI service is offline or times out so core operations never fail.
 */
export class AnalyticsBridgeService {
  constructor(
    private readonly db: DbTransactionManager,
    private readonly cache: RedisCacheService,
    private readonly auditRepo: AuditRepository,
    private readonly aiServiceUrl: string,
    private readonly fetchImpl: typeof fetch = fetch
  ) {}

  async runClusterAnalysis(
    actor: ActorContext,
    params: {
      villageId: string;
      syndromeCategory:
        | "FEVER_CLUSTER"
        | "RESPIRATORY_CLUSTER"
        | "DIARRHOEA_VOMITING"
        | "HEAT_ILLNESS_CLUSTER";
    }
  ): Promise<ClusterAnalysisResponse> {
    const agg = await this.db.withAuthorizedTransaction(actor, async (tx) => {
      const villageRes = await tx.query<{
        id: string;
        name: string;
        estimated_population: number | null;
      }>(
        `SELECT id, name, estimated_population FROM villages WHERE id = $1 LIMIT 1`,
        [params.villageId]
      );
      const village = villageRes.rows[0] ?? {
        id: params.villageId,
        name: "Assigned Village",
        estimated_population: null,
      };

      const visitCountRes = await tx.query<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt
         FROM health_visits
         WHERE village_id = $1 AND recorded_at >= NOW() - INTERVAL '7 days'`,
        [params.villageId]
      );
      const observed = Number.parseInt(visitCountRes.rows[0]?.cnt ?? "0", 10);
      return {
        villageId: village.id,
        villageName: village.name,
        populationDenominator: village.estimated_population,
        observedCount: observed,
        baselineMean: 3.0,
        baselineStddev: 1.5,
      };
    });

    const analysisId = `an-${crypto.randomUUID().slice(0, 8)}`;
    const periodLabel = "Last 7 Days";
    const smallCellSuppressed = agg.observedCount > 0 && agg.observedCount < 5;
    const zScore = Number(((agg.observedCount - agg.baselineMean) / 1.5).toFixed(2));
    const ratio = Number((agg.observedCount / 3.0).toFixed(2));
    const attackRatePer1000 =
      agg.populationDenominator && agg.populationDenominator >= 100 && !smallCellSuppressed
        ? Number(((agg.observedCount / agg.populationDenominator) * 1000).toFixed(2))
        : null;

    let result: ClusterAnalysisResponse = {
      analysisId,
      villageId: agg.villageId,
      villageName: agg.villageName,
      syndromeCategory: params.syndromeCategory,
      periodLabel,
      observedCountDisplay: smallCellSuppressed ? "<5 (suppressed for k-anonymity)" : String(agg.observedCount),
      smallCellSuppressed,
      baselineMean: agg.baselineMean,
      zScore,
      anomalyRatio: ratio,
      attackRatePer1000,
      signalLevel: !smallCellSuppressed && (zScore >= 2.5 || ratio >= 2) ? "ELEVATED_ANOMALY" : "BASELINE",
      narrative: `${agg.villageName} recorded ${smallCellSuppressed ? "<5 (suppressed)" : agg.observedCount} screening(s) in the last 7 days vs. baseline 3.0. Medical Officer verification is required.`,
      narrativeSource: "DETERMINISTIC_FALLBACK",
      aiSupportLabel: "Screening insight; clinical verification required.",
    };

    // Call Python FastAPI AI analyzer with strictly de-identified aggregate fields only
    try {
      const resp = await this.fetchImpl(`${this.aiServiceUrl}/api/v1/ai/analyze-cluster`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(5000),
        body: JSON.stringify({
          analysis_id: analysisId,
          village_name: agg.villageName,
          syndrome_category: params.syndromeCategory,
          period_label: periodLabel,
          observed_count: agg.observedCount,
          baseline_mean: agg.baselineMean,
          baseline_stddev: agg.baselineStddev,
          population_denominator: agg.populationDenominator,
        }),
      });
      if (resp.ok) {
        const json = (await resp.json()) as {
          ok?: boolean;
          analysis?: {
            observed_count_display: string;
            small_cell_suppressed: boolean;
            z_score: number;
            anomaly_ratio: number;
            attack_rate_per_1000: number | null;
            signal_level: "BASELINE" | "WATCH" | "ELEVATED_ANOMALY";
          };
          explanation?: { narrative: string; source: string };
        };
        if (json.ok && json.analysis && json.explanation) {
          result = {
            ...result,
            observedCountDisplay: json.analysis.observed_count_display,
            smallCellSuppressed: json.analysis.small_cell_suppressed,
            zScore: json.analysis.z_score,
            anomalyRatio: json.analysis.anomaly_ratio,
            attackRatePer1000: json.analysis.attack_rate_per_1000,
            signalLevel: json.analysis.signal_level,
            narrative: json.explanation.narrative,
            narrativeSource: json.explanation.source,
          };
        }
      }
    } catch {
      // Deterministic local summary already populated cleanly
    }

    await this.db.withAuthorizedTransaction(actor, async (tx) => {
      await tx.query(
        `INSERT INTO outbreak_analyses (
           village_id, period_start, period_end, symptom_category,
           aggregate_case_count, baseline_case_count, population_denominator,
           attack_rate_per_1000, analysis_method_version, is_ai_generated,
           ai_provider, summary_text, verification_status
         )
         VALUES (
           $1, (CURRENT_DATE - INTERVAL '7 days')::date, CURRENT_DATE, $2,
           $3, $4, $5, $6, 'py-deterministic-v1', $7, $8, $9, 'PENDING_REVIEW'
         )`,
        [
          agg.villageId,
          params.syndromeCategory,
          agg.observedCount,
          agg.baselineMean,
          agg.populationDenominator,
          result.attackRatePer1000,
          result.narrativeSource === "GEMINI_PRIVACY_GATED",
          result.narrativeSource,
          result.narrative,
        ]
      );
      await this.auditRepo.appendAuditEvent(tx, {
        actorUserId: actor.userId,
        actorRole: actor.roles[0] ?? "DOCTOR",
        action: "OUTBREAK_CLUSTER_ANALYZED",
        entityType: "OUTBREAK_ANALYSIS",
        entityId: agg.villageId,
        correlationId: actor.correlationId,
        safeMetadata: {
          signalLevel: result.signalLevel,
          narrativeSource: result.narrativeSource,
        },
      });
    });

    return result;
  }

  async generateReport(
    actor: ActorContext,
    roleScope: "DOCTOR" | "SUPERVISOR"
  ): Promise<GeneratedAggregateReportResponse> {
    const scopeKey = `${roleScope}:${actor.assignedPhcIds[0] ?? actor.userId}`;
    const periodEnd = new Date().toISOString().slice(0, 10);
    const periodStart = new Date(Date.now() - 7 * 86400_000).toISOString().slice(0, 10);
    const cacheKey = CacheKeys.coverageAnalytics(scopeKey, `${periodStart}_${periodEnd}`);

    const cached = await this.cache.get<GeneratedAggregateReportResponse>(cacheKey);
    if (cached) {
      return { ...cached, cached: true };
    }

    const villagesData = await this.db.withAuthorizedTransaction(actor, async (tx) => {
      const resRows = await tx.query<{
        id: string;
        name: string;
        visits_7d: string;
        green_count: string;
        amber_count: string;
        orange_count: string;
        red_count: string;
      }>(
        `SELECT v.id, v.name,
                COUNT(hv.id)::text AS visits_7d,
                COUNT(*) FILTER (WHERE re.screening_risk_level = 'GREEN')::text AS green_count,
                COUNT(*) FILTER (WHERE re.screening_risk_level = 'AMBER')::text AS amber_count,
                COUNT(*) FILTER (WHERE re.screening_risk_level = 'ORANGE')::text AS orange_count,
                COUNT(*) FILTER (WHERE re.screening_risk_level = 'RED')::text AS red_count
         FROM villages v
         LEFT JOIN health_visits hv ON hv.village_id = v.id AND hv.recorded_at >= NOW() - INTERVAL '7 days'
         LEFT JOIN risk_evaluations re ON re.visit_id = hv.id
         WHERE v.status = 'ACTIVE'
         GROUP BY v.id, v.name
         ORDER BY v.name ASC`
      );
      return resRows.rows.map((r) => ({
        village_name: r.name,
        visits_7d: Number.parseInt(r.visits_7d, 10),
        green_count: Number.parseInt(r.green_count, 10),
        amber_count: Number.parseInt(r.amber_count, 10),
        orange_count: Number.parseInt(r.orange_count, 10),
        red_count: Number.parseInt(r.red_count, 10),
        screened_households: 0,
        total_households: 1,
      }));
    });

    const reportId = `rpt-${crypto.randomUUID().slice(0, 8)}`;
    const scopeLabel = roleScope === "DOCTOR" ? "PHC Clinical Catchment" : "Block Operations Catchment";
    const totalVisits = villagesData.reduce((acc, v) => acc + v.visits_7d, 0);
    const totalHighRisk = villagesData.reduce((acc, v) => acc + v.orange_count + v.red_count, 0);
    const anySuppressed = villagesData.some(
      (v) => (v.red_count > 0 && v.red_count < 5) || (v.orange_count > 0 && v.orange_count < 5)
    );

    let report: GeneratedAggregateReportResponse = {
      reportId,
      roleScope,
      scopeLabel,
      periodStart,
      periodEnd,
      totalVisits,
      totalHighRisk,
      blockCoveragePct: 0,
      smallCellSuppressed: anySuppressed,
      executiveNarrative: `${scopeLabel} recorded ${totalVisits} screenings and ${totalHighRisk} high-risk flags over ${periodStart} to ${periodEnd}.`,
      narrativeSource: "DETERMINISTIC_FALLBACK",
      markdownReport: `# SwasthSetu Report (${scopeLabel})\nTotal Screenings: ${totalVisits} | High-Risk: ${totalHighRisk}`,
      cached: false,
      disclaimer: "De-identified aggregate report only; not a clinical diagnosis.",
    };

    if (villagesData.length > 0) {
      try {
        const resp = await this.fetchImpl(`${this.aiServiceUrl}/api/v1/ai/generate-report`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(6000),
          body: JSON.stringify({
            report_id: reportId,
            scope_label: scopeLabel,
            role_scope: roleScope,
            period_start: periodStart,
            period_end: periodEnd,
            villages: villagesData,
          }),
        });
        if (resp.ok) {
          const json = (await resp.json()) as {
            ok?: boolean;
            report?: {
              total_visits: number;
              total_high_risk: number;
              block_coverage_pct: number;
              small_cell_suppressed: boolean;
              executive_narrative: string;
              narrative_source: string;
              markdown_report: string;
              disclaimer: string;
            };
          };
          if (json.ok && json.report) {
            report = {
              reportId,
              roleScope,
              scopeLabel,
              periodStart,
              periodEnd,
              totalVisits: json.report.total_visits,
              totalHighRisk: json.report.total_high_risk,
              blockCoveragePct: json.report.block_coverage_pct,
              smallCellSuppressed: json.report.small_cell_suppressed,
              executiveNarrative: json.report.executive_narrative,
              narrativeSource: json.report.narrative_source,
              markdownReport: json.report.markdown_report,
              cached: false,
              disclaimer: json.report.disclaimer,
            };
          }
        }
      } catch {
        // Fallback summary remains active cleanly
      }
    }

    await this.db.withAuthorizedTransaction(actor, async (tx) => {
      await tx.query(
        `INSERT INTO village_aggregate_reports (
           phc_id, period_start, period_end, aggregate_payload,
           small_cell_suppressed, is_ai_generated, ai_provider,
           summary_text, review_status, generated_by, is_synthetic
         )
         VALUES ($1, $2::date, $3::date, $4::jsonb, $5, $6, $7, $8, 'PENDING_REVIEW', $9, true)`,
        [
          actor.assignedPhcIds[0] ?? null,
          periodStart,
          periodEnd,
          JSON.stringify({ villagesCount: villagesData.length, totalVisits, totalHighRisk }),
          report.smallCellSuppressed,
          report.narrativeSource === "GEMINI_PRIVACY_GATED",
          report.narrativeSource,
          report.executiveNarrative,
          actor.userId,
        ]
      );
      await this.auditRepo.appendAuditEvent(tx, {
        actorUserId: actor.userId,
        actorRole: actor.roles[0] ?? roleScope,
        action: "AGGREGATE_REPORT_GENERATED",
        entityType: "VILLAGE_AGGREGATE_REPORT",
        correlationId: actor.correlationId,
        safeMetadata: { roleScope, totalVisits, totalHighRisk, narrativeSource: report.narrativeSource },
      });
    });

    await this.cache.setWithTTL(cacheKey, report, DefaultCacheTtlSeconds.coverageAnalytics);
    return report;
  }
}
