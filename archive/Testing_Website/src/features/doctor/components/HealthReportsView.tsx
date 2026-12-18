"use client";

import * as React from "react";
import { Download, FileSpreadsheet, Printer } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, useToast } from "@/components/ui";
import type { HealthReportData } from "@/types/domain";

export interface HealthReportsViewProps {
  report: HealthReportData;
}

const WEEK_LABELS = ["Wk 1", "Wk 2", "Wk 3", "Wk 4", "Wk 5", "Wk 6"];

export function HealthReportsView({ report }: HealthReportsViewProps) {
  const { toast } = useToast();
  const maxWeekly = Math.max(...report.weeklySeries, 1);

  const handleExportCsv = () => {
    const csvLines = [
      "Metric,Value",
      `Total Screenings,${report.totalScreenings}`,
      `Households Covered,${report.householdsCovered}`,
      `High-Risk Cases,${report.highRiskCases}`,
      `PHC Referrals,${report.referrals}`,
      `Follow-up Completion (%),${report.followUpCompletionPct}`,
      `Active Villages,${report.activeVillages}`,
    ];
    const blob = new Blob([csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "phc-rampur-clinical-summary.csv";
    link.click();
    URL.revokeObjectURL(url);
    toast({
      title: "CSV report downloaded",
      description: "Saved phc-rampur-clinical-summary.csv with aggregate PHC metrics.",
      variant: "success",
    });
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-ink">
            PHC Health Reports &amp; Exports
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Weekly screening throughput, risk cohort breakdown, and PHC referral completion audits.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Button variant="outline" onClick={handlePrint}>
            <Printer className="h-4 w-4" />
            Print Summary
          </Button>
          <Button variant="primary" onClick={handleExportCsv}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* 6 Summary Tiles */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
        {[
          { label: "Total Screenings", value: report.totalScreenings.toLocaleString() },
          { label: "Households Covered", value: report.householdsCovered.toLocaleString() },
          { label: "High-Risk Cases", value: report.highRiskCases },
          { label: "PHC Referrals", value: report.referrals },
          { label: "Follow-up Rate", value: `${report.followUpCompletionPct}%` },
          { label: "Active Villages", value: report.activeVillages },
        ].map((metric) => (
          <div
            key={metric.label}
            className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-sm"
          >
            <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
              {metric.label}
            </p>
            <p className="mt-2 font-display text-2xl font-extrabold text-ink">{metric.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>6-Week PHC Screening Trend</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-end gap-4 pt-4" style={{ height: 220 }}>
              {report.weeklySeries.map((val, idx) => (
                <div
                  key={WEEK_LABELS[idx] ?? idx}
                  className="flex flex-1 flex-col items-center gap-2"
                >
                  <span className="font-mono text-xs font-bold text-ink">{val}</span>
                  <div
                    className="flex w-full items-end rounded-xl bg-canvas p-1"
                    style={{ height: 150 }}
                  >
                    <div
                      className="w-full rounded-lg bg-teal transition-all"
                      style={{ height: `${Math.max(12, Math.round((val / maxWeekly) * 140))}px` }}
                    />
                  </div>
                  <span className="text-xs font-medium text-ink-muted">
                    {WEEK_LABELS[idx] ?? `W${idx + 1}`}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Clinical Screening Cohort Mix</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4 pt-2">
              {report.categories.map((cat) => (
                <div key={cat.label}>
                  <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
                    <span className="text-ink">{cat.label}</span>
                    <span className="font-mono text-ink-muted">{cat.pct}%</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-canvas">
                    <div
                      className={`h-full rounded-full ${cat.colorClass}`}
                      style={{ width: `${cat.pct}%` }}
                    />
                  </div>
                </div>
              ))}

              <div className="mt-5 flex items-center gap-2 rounded-xl border border-border-subtle bg-canvas p-3 text-xs text-ink-muted">
                <FileSpreadsheet className="h-4 w-4 shrink-0 text-teal" />
                <span>
                  All exported statistics reflect verified ASHA mobile sync batches received by PHC
                  Rampur.
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
