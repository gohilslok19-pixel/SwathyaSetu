"use client";

import * as React from "react";
import { Download, FileBarChart2, RefreshCw, Sparkles } from "lucide-react";
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  useToast,
} from "@/components/ui";
import { getPortalService } from "@/services";
import type {
  DoctorOverviewData,
  PortalGeneratedReportResult,
  PortalVillageSummary,
} from "@/types/portal";

/**
 * Aggregated health reports & anonymized CSV export for PHC Doctors.
 * Strictly strips patient names/IDs from exported reports.
 */
export function DoctorReportsView() {
  const { toast } = useToast();
  const [overview, setOverview] = React.useState<DoctorOverviewData | null>(null);
  const [villages, setVillages] = React.useState<PortalVillageSummary[]>([]);
  const [aiReport, setAiReport] = React.useState<PortalGeneratedReportResult | null>(null);
  const [generating, setGenerating] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const portal = getPortalService();
      const [ov, vList] = await Promise.all([
        portal.getDoctorOverview(),
        portal.listVillages(),
      ]);
      setOverview(ov);
      setVillages(vList);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to generate report preview.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleGenerateAiReport = async () => {
    setGenerating(true);
    try {
      const report = await getPortalService().generateAggregateReport("DOCTOR");
      setAiReport(report);
      toast({
        title: "AI aggregate report generated",
        description: `Source: ${report.narrativeSource}${report.cached ? " (Redis cache hit)" : ""}`,
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Report generation failed",
        description: err instanceof Error ? err.message : "Could not generate report.",
        variant: "critical",
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadCsv = () => {
    if (villages.length === 0) return;
    const headers = [
      "Village",
      "PHC",
      "Visits7d",
      "Green",
      "Amber",
      "Orange",
      "Red",
      "CoveragePct",
    ];
    const rows = villages.map((v) => {
      const cov = Math.round((v.screenedHouseholds / Math.max(1, v.totalHouseholds)) * 100);
      return [
        v.name,
        v.phcName,
        v.totalVisits7d,
        v.greenCount,
        v.amberCount,
        v.orangeCount,
        v.redCount,
        cov,
      ].join(",");
    });
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `swasthsetu-phc-aggregate-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast({
      title: "De-identified CSV exported",
      description: "Village-level aggregate counts downloaded without PII.",
      variant: "success",
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-ink">
            PHC Aggregated Health Reports
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            De-identified weekly village screening summaries and referral breakdown.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => void loadData()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void handleGenerateAiReport()}
            disabled={loading || generating}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {generating ? "Generating..." : "Generate AI Report"}
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handleDownloadCsv}
            disabled={loading || villages.length === 0}
          >
            <Download className="h-3.5 w-3.5" />
            Export De-identified CSV
          </Button>
        </div>
      </div>

      <AlertBanner
        variant="info"
        title="Synthetic Aggregate Preview"
        description="Exported files include only village-level screening counts and percentages. No patient names, household labels, phone numbers, or identifiers are exported."
      />

      {aiReport ? (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">{aiReport.scopeLabel} — Executive Report</CardTitle>
              <CardDescription>
                {aiReport.periodStart} to {aiReport.periodEnd} • Source: {aiReport.narrativeSource}
                {aiReport.cached ? " • Served from Redis cache" : ""}
              </CardDescription>
            </div>
            <Badge variant={aiReport.smallCellSuppressed ? "warning" : "teal"}>
              {aiReport.smallCellSuppressed ? "Small cells (<5) suppressed" : "Aggregate Ready"}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="text-ink">{aiReport.executiveNarrative}</p>
            <pre className="max-h-56 overflow-auto rounded-lg border border-border-subtle bg-canvas p-3 text-xs text-ink-secondary whitespace-pre-wrap">
              {aiReport.markdownReport}
            </pre>
            <p className="text-xs text-ink-muted">{aiReport.disclaimer}</p>
          </CardContent>
        </Card>
      ) : null}

      {error ? (
        <AlertBanner
          variant="critical"
          title="Error loading reports"
          description={error}
        />
      ) : loading || !overview ? (
        <div className="h-44 animate-pulse rounded-xl border border-border-subtle bg-surface" />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileBarChart2 className="h-4 w-4 text-teal" />
              Village Risk & Screening Distribution (Last 7 Days)
            </CardTitle>
            <CardDescription>
              Total screened patients in active cohort: {overview.kpis.totalScreened} • Active
              referrals: {overview.kpis.referredCount}
            </CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-border-subtle text-left text-xs uppercase text-ink-muted">
                  <th className="py-2 pr-4">Village</th>
                  <th className="py-2 pr-4">PHC</th>
                  <th className="py-2 pr-4">Visits (7d)</th>
                  <th className="py-2 pr-4">GREEN</th>
                  <th className="py-2 pr-4">AMBER</th>
                  <th className="py-2 pr-4">ORANGE</th>
                  <th className="py-2 pr-4">RED</th>
                  <th className="py-2">Household Coverage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {villages.map((v) => {
                  const pct = Math.round(
                    (v.screenedHouseholds / Math.max(1, v.totalHouseholds)) * 100
                  );
                  return (
                    <tr key={v.id}>
                      <td className="py-3 pr-4 font-semibold text-ink">{v.name}</td>
                      <td className="py-3 pr-4 text-ink-secondary">{v.phcName}</td>
                      <td className="py-3 pr-4">{v.totalVisits7d}</td>
                      <td className="py-3 pr-4">
                        <Badge variant="success">{v.greenCount}</Badge>
                      </td>
                      <td className="py-3 pr-4">
                        <Badge variant="warning">{v.amberCount}</Badge>
                      </td>
                      <td className="py-3 pr-4">
                        <Badge variant="warning">{v.orangeCount}</Badge>
                      </td>
                      <td className="py-3 pr-4">
                        <Badge variant="critical">{v.redCount}</Badge>
                      </td>
                      <td className="py-3 font-medium">
                        {pct}% ({v.screenedHouseholds}/{v.totalHouseholds})
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
