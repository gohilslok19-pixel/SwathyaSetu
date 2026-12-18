"use client";

import * as React from "react";
import { Download, FileBarChart2, Printer } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, useToast } from "@/components/ui";
import type { SupervisorOverviewData } from "@/types/domain";

export interface ReportsAnalyticsViewProps {
  overview: SupervisorOverviewData;
}

export function ReportsAnalyticsView({ overview }: ReportsAnalyticsViewProps) {
  const { toast } = useToast();

  const handleExportCsv = () => {
    const lines = [
      "Village,PHC,ASHAs,ScreenedHouseholds,TotalHouseholds,CoveragePct,WeeklyVolume,HighRiskCount,Status",
      ...overview.villages.map(
        (v) =>
          `${v.name},${v.phcName},${v.ashaCount},${v.screenedHouseholds},${v.totalHouseholds},${v.coveragePct}%,${v.screeningsThisWeek},${v.highRiskCount},${v.status}`
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "rampur-block-operational-analytics.csv";
    link.click();
    URL.revokeObjectURL(url);
    toast({
      title: "Block CSV exported",
      description: "Saved aggregate village operations CSV (privacy-safe, zero PII).",
      variant: "success",
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-ink">
            Block Operational Reports &amp; Analytics
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Privacy-safe aggregate analytics for district reviews, ASHA sync reliability, and camp
            planning.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print Brief
          </Button>
          <Button variant="primary" onClick={handleExportCsv}>
            <Download className="h-4 w-4" />
            Export Block CSV
          </Button>
        </div>
      </div>

      {/* Block Totals */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-sm">
          <p className="text-xs font-semibold text-ink-muted">Monthly Screenings</p>
          <p className="mt-1.5 font-display text-2xl font-extrabold text-ink">
            {overview.kpis.screeningsThisWeek}
          </p>
          <p className="text-xs text-teal">{overview.reportingPeriod}</p>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-sm">
          <p className="text-xs font-semibold text-ink-muted">Active Field ASHAs</p>
          <p className="mt-1.5 font-display text-2xl font-extrabold text-ink">
            {overview.kpis.activeAshas} / {overview.kpis.totalAshas}
          </p>
          <p className="text-xs text-ink-muted">Synced within 24h window</p>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-sm">
          <p className="text-xs font-semibold text-ink-muted">Block Household Coverage</p>
          <p className="mt-1.5 font-display text-2xl font-extrabold text-ink">
            {overview.kpis.villageCoveragePct}%
          </p>
          <p className="text-xs text-ink-muted">Across {overview.kpis.totalVillages} villages</p>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-sm">
          <p className="text-xs font-semibold text-ink-muted">Active Block Alerts</p>
          <p className="mt-1.5 font-display text-2xl font-extrabold text-risk-critical-text">
            {overview.kpis.activeResponseAlerts}
          </p>
          <p className="text-xs text-ink-muted">Coordinated with PHC team</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Village Operational Summary Table</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border-subtle bg-canvas text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Village</th>
                  <th className="px-4 py-3">PHC</th>
                  <th className="px-4 py-3">ASHAs</th>
                  <th className="px-4 py-3">Coverage</th>
                  <th className="px-4 py-3">Weekly Visits</th>
                  <th className="px-4 py-3">Aggregate Flagged</th>
                  <th className="px-4 py-3">Next Camp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {overview.villages.map((v) => (
                  <tr key={v.id}>
                    <td className="px-4 py-3 font-semibold text-ink">{v.name}</td>
                    <td className="px-4 py-3 text-ink-muted">{v.phcName}</td>
                    <td className="px-4 py-3 font-mono">{v.ashaCount}</td>
                    <td className="px-4 py-3 font-mono font-semibold text-ink">
                      {v.coveragePct}%
                    </td>
                    <td className="px-4 py-3 font-mono">
                      {v.screeningsThisWeek} / {v.weeklyTarget}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-risk-critical-text">
                      {v.highRiskCount}
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-muted">{v.upcomingCamp}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-border-subtle bg-canvas p-3 text-xs text-ink-muted">
            <FileBarChart2 className="h-4 w-4 shrink-0 text-teal" />
            <span>
              Operational exports exclude patient names, phone numbers, and clinical case notes per
              SwasthSetu role-isolation rules.
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
