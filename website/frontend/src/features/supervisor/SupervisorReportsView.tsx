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
import type { PortalGeneratedReportResult, SupervisorOverviewData } from "@/types/portal";

/**
 * Block-level aggregate coverage and risk trends report view for Supervisors.
 */
export function SupervisorReportsView() {
  const { toast } = useToast();
  const [data, setData] = React.useState<SupervisorOverviewData | null>(null);
  const [aiReport, setAiReport] = React.useState<PortalGeneratedReportResult | null>(null);
  const [generating, setGenerating] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const ov = await getPortalService().getSupervisorOverview();
      setData(ov);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load block analytics.");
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
      const report = await getPortalService().generateAggregateReport("SUPERVISOR");
      setAiReport(report);
      toast({
        title: "Block AI report generated",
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

  const handleExport = () => {
    if (!data) return;
    const header = "Village,AssignedDoctor,ASHAs,ScreenedHH,TotalHH,Visits7d,Status";
    const rows = data.villages.map((v) =>
      [
        v.name,
        v.assignedDoctorName,
        v.ashaCount,
        v.screenedHouseholds,
        v.totalHouseholds,
        v.totalVisits7d,
        v.status,
      ].join(",")
    );
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `swasthsetu-block-operations-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast({
      title: "Block aggregate CSV exported",
      description: "De-identified village operational summary downloaded.",
      variant: "success",
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-ink">
            Block Coverage & Operations Reports
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Aggregate block healthcare analytics without individual patient exposure.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => void loadData()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void handleGenerateAiReport()}
            disabled={!data || generating}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {generating ? "Generating..." : "Generate AI Report"}
          </Button>
          <Button variant="primary" size="sm" onClick={handleExport} disabled={!data}>
            <Download className="h-3.5 w-3.5" />
            Export Block CSV
          </Button>
        </div>
      </div>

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
        <AlertBanner variant="critical" title="Error loading report" description={error} />
      ) : loading || !data ? (
        <div className="h-44 animate-pulse rounded-xl bg-surface-muted" />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileBarChart2 className="h-4 w-4 text-teal" />
              Block Aggregate Coverage Snapshot
            </CardTitle>
            <CardDescription>
              Block household coverage: {data.kpis.householdCoveragePct}% • Weekly screenings:{" "}
              {data.kpis.visitsThisWeek}
            </CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-border-subtle text-left text-xs uppercase text-ink-muted">
                  <th className="py-2 pr-4">Village</th>
                  <th className="py-2 pr-4">Assigned Doctor</th>
                  <th className="py-2 pr-4">ASHAs</th>
                  <th className="py-2 pr-4">Visits 7d</th>
                  <th className="py-2 pr-4">High-Risk (O+R)</th>
                  <th className="py-2">HH Coverage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {data.villages.map((v) => {
                  const pct = Math.round(
                    (v.screenedHouseholds / Math.max(1, v.totalHouseholds)) * 100
                  );
                  return (
                    <tr key={v.id}>
                      <td className="py-3 pr-4 font-semibold text-ink">{v.name}</td>
                      <td className="py-3 pr-4 text-ink-secondary">{v.assignedDoctorName}</td>
                      <td className="py-3 pr-4">{v.ashaCount}</td>
                      <td className="py-3 pr-4">{v.totalVisits7d}</td>
                      <td className="py-3 pr-4">
                        <Badge variant={v.redCount > 0 ? "critical" : "warning"}>
                          {v.orangeCount + v.redCount}
                        </Badge>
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
