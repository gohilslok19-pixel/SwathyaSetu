"use client";

import * as React from "react";
import { Activity, AlertTriangle, CheckCircle2, RefreshCw, Sparkles, XCircle } from "lucide-react";
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Select,
  useToast,
} from "@/components/ui";
import { getPortalService } from "@/services";
import type {
  OutbreakInsightCard,
  PortalClusterAnalysisResult,
  PortalVillageSummary,
} from "@/types/portal";

export interface OutbreakInsightsViewProps {
  actorName: string;
}

/**
 * Screening insight & cluster review workflow.
 * Never displays AI output as a clinical diagnosis and always requires human confirmation.
 */
export function OutbreakInsightsView({ actorName }: OutbreakInsightsViewProps) {
  const { toast } = useToast();
  const [insights, setInsights] = React.useState<OutbreakInsightCard[]>([]);
  const [villages, setVillages] = React.useState<PortalVillageSummary[]>([]);
  const [selectedVillageId, setSelectedVillageId] = React.useState("");
  const [syndromeCategory, setSyndromeCategory] = React.useState<
    "FEVER_CLUSTER" | "RESPIRATORY_CLUSTER" | "DIARRHOEA_VOMITING" | "HEAT_ILLNESS_CLUSTER"
  >("FEVER_CLUSTER");
  const [analysisResult, setAnalysisResult] = React.useState<PortalClusterAnalysisResult | null>(
    null
  );
  const [analyzing, setAnalyzing] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [submittingId, setSubmittingId] = React.useState<string | null>(null);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const portal = getPortalService();
      const [items, vList] = await Promise.all([
        portal.listOutbreakInsights(),
        portal.listVillages(),
      ]);
      setInsights(items);
      setVillages(vList);
      if (!selectedVillageId && vList[0]) {
        setSelectedVillageId(vList[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load outbreak insights.");
    } finally {
      setLoading(false);
    }
  }, [selectedVillageId]);

  const handleRunAiAnalyzer = async () => {
    if (!selectedVillageId) return;
    setAnalyzing(true);
    try {
      const res = await getPortalService().runAiClusterAnalysis({
        villageId: selectedVillageId,
        syndromeCategory,
        actorName,
      });
      setAnalysisResult(res);
      toast({
        title: "De-identified cluster analysis completed",
        description: `Source: ${res.narrativeSource} • Signal: ${res.signalLevel}`,
        variant: res.signalLevel === "ELEVATED_ANOMALY" ? "warning" : "info",
      });
    } catch (err) {
      toast({
        title: "AI cluster analyzer error",
        description: err instanceof Error ? err.message : "Failed to analyze cluster.",
        variant: "critical",
      });
    } finally {
      setAnalyzing(false);
    }
  };

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleReview = async (
    insightId: string,
    decision: "CONFIRMED_OUTBREAK" | "FALSE_ALARM"
  ) => {
    setSubmittingId(insightId);
    try {
      await getPortalService().reviewOutbreakInsight({
        insightId,
        decision,
        actorName,
      });
      toast({
        title:
          decision === "CONFIRMED_OUTBREAK"
            ? "Cluster confirmed & Supervisor task created"
            : "Marked as non-outbreak variation",
        description:
          decision === "CONFIRMED_OUTBREAK"
            ? "Linked PHC verification response task opened in Supervisor operations."
            : "Signal archived with clinical verification audit entry.",
        variant: decision === "CONFIRMED_OUTBREAK" ? "warning" : "info",
      });
      await loadData();
    } catch (err) {
      toast({
        title: "Review update failed",
        description: err instanceof Error ? err.message : "Could not record verification.",
        variant: "critical",
      });
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-ink">
            Village Symptom Cluster & Outbreak Insights
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Aggregate signal monitoring. An anomaly is not a confirmed outbreak without clinical verification.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => void loadData()}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      <AlertBanner
        variant="info"
        title="Epidemiological Governance Rule"
        description="All cluster cards use de-identified aggregate counts. Attack rates per 1,000 are shown only when a validated village population denominator is present."
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-teal" />
            AI Privacy-Gated Cluster Analyzer
          </CardTitle>
          <CardDescription>
            Computes deterministic anomaly Z-score & ratio from aggregate PostgreSQL counts and enriches with sanitized Gemini/fallback narrative (zero PII).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3 items-end">
            <Select
              label="Target Village"
              value={selectedVillageId}
              onChange={(e) => setSelectedVillageId(e.target.value)}
              options={villages.map((v) => ({ value: v.id, label: v.name }))}
            />
            <Select
              label="Syndrome Category"
              value={syndromeCategory}
              onChange={(e) =>
                setSyndromeCategory(
                  e.target.value as
                    | "FEVER_CLUSTER"
                    | "RESPIRATORY_CLUSTER"
                    | "DIARRHOEA_VOMITING"
                    | "HEAT_ILLNESS_CLUSTER"
                )
              }
              options={[
                { value: "FEVER_CLUSTER", label: "Fever Cluster" },
                { value: "RESPIRATORY_CLUSTER", label: "Respiratory Cluster" },
                { value: "DIARRHOEA_VOMITING", label: "Diarrhoea / Vomiting" },
                { value: "HEAT_ILLNESS_CLUSTER", label: "Heat Illness Cluster" },
              ]}
            />
            <Button
              variant="primary"
              disabled={analyzing || !selectedVillageId}
              onClick={() => void handleRunAiAnalyzer()}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {analyzing ? "Analyzing..." : "Run AI Cluster Analysis"}
            </Button>
          </div>
          {analysisResult ? (
            <div className="rounded-xl border border-border-subtle bg-canvas/60 p-4 text-xs space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-sm text-ink">
                  {analysisResult.villageName} — {analysisResult.syndromeCategory}
                </span>
                <div className="flex gap-1.5">
                  <Badge variant={analysisResult.signalLevel === "ELEVATED_ANOMALY" ? "critical" : "info"}>
                    {analysisResult.signalLevel}
                  </Badge>
                  <Badge variant="neutral">{analysisResult.narrativeSource}</Badge>
                </div>
              </div>
              <p className="text-ink-secondary">{analysisResult.narrative}</p>
              <p className="text-ink-muted">
                Observed: {analysisResult.observedCountDisplay} • Baseline: {analysisResult.baselineMean} • Z-score:{" "}
                {analysisResult.zScore} • {analysisResult.aiSupportLabel}
              </p>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {error ? (
        <AlertBanner
          variant="critical"
          title="Unable to load cluster insights"
          description={error}
        />
      ) : loading ? (
        <div className="h-44 animate-pulse rounded-xl border border-border-subtle bg-surface" />
      ) : insights.length === 0 ? (
        <EmptyState
          title="No active symptom cluster signals"
          description="No village aggregate count currently exceeds its configured screening baseline."
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {insights.map((card) => (
            <Card key={card.id}>
              <CardHeader className="flex flex-row items-start justify-between gap-3">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Activity className="h-4 w-4 text-teal" />
                    {card.villageName} — {card.syndromeCategory.replaceAll("_", " ")}
                  </CardTitle>
                  <CardDescription>{card.periodLabel}</CardDescription>
                </div>
                <Badge
                  variant={
                    card.status === "CONFIRMED_OUTBREAK"
                      ? "critical"
                      : card.status === "FALSE_ALARM"
                      ? "neutral"
                      : "warning"
                  }
                >
                  {card.status.replaceAll("_", " ")}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <div className="grid grid-cols-3 gap-2 rounded-lg border border-border-subtle bg-canvas p-3 text-center">
                  <div>
                    <p className="text-[11px] uppercase text-ink-muted">Observed Cases</p>
                    <p className="text-lg font-bold text-ink">{card.recentCount}</p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase text-ink-muted">Baseline Avg</p>
                    <p className="text-lg font-bold text-ink">{card.baselineCount}</p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase text-ink-muted">Attack Rate / 1k</p>
                    <p className="text-lg font-bold text-ink">
                      {card.attackRatePer1000 !== null ? card.attackRatePer1000.toFixed(1) : "N/A"}
                    </p>
                  </div>
                </div>

                {card.populationDenominator === null ? (
                  <p className="text-xs text-risk-warning-text">
                    Population denominator unavailable — attack rate suppressed per strict analytics rule.
                  </p>
                ) : (
                  <p className="text-xs text-ink-muted">
                    Population denominator: {card.populationDenominator.toLocaleString("en-IN")}
                  </p>
                )}

                <p className="text-xs text-ink-secondary">{card.reasonText}</p>

                <div className="flex items-center gap-1.5 text-xs font-medium text-navy">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {card.aiSupportLabel}
                </div>

                {card.status === "UNREVIEWED" ? (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={submittingId === card.id}
                      onClick={() => void handleReview(card.id, "CONFIRMED_OUTBREAK")}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Confirm & Escalate to Supervisor
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={submittingId === card.id}
                      onClick={() => void handleReview(card.id, "FALSE_ALARM")}
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Mark False Alarm
                    </Button>
                  </div>
                ) : (
                  <p className="text-xs text-ink-muted">
                    Verified by {card.reviewedBy ?? "Medical Officer"}
                  </p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
