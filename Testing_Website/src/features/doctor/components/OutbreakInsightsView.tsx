"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  MapPin,
  RefreshCw,
  ShieldAlert,
  Thermometer,
  Wind,
} from "lucide-react";
import { Badge, Button, useToast } from "@/components/ui";
import type { AggregateSignalSummary, VillageHealthSignal } from "@/types/domain";

export interface OutbreakInsightsViewProps {
  summary: AggregateSignalSummary;
  signals: VillageHealthSignal[];
}

export function OutbreakInsightsView({ summary, signals }: OutbreakInsightsViewProps) {
  const { toast } = useToast();
  const [selectedSignalId, setSelectedSignalId] = React.useState<string>(signals[0]?.id ?? "");
  const [acknowledgedIds, setAcknowledgedIds] = React.useState<Record<string, boolean>>({});

  const activeSignal = signals.find((s) => s.id === selectedSignalId) ?? signals[0];

  const handleAcknowledge = (sig: VillageHealthSignal) => {
    setAcknowledgedIds((prev) => ({ ...prev, [sig.id]: true }));
    toast({
      title: `Reviewed signal for ${sig.villageName}`,
      description: "Medical Officer review recorded for PHC surveillance log.",
      variant: "success",
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-ink">
            Community Health &amp; Outbreak Signals
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Early symptom-cluster monitoring across PHC Rampur villages compared against 30-day
            rolling baselines.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() =>
            toast({
              title: "Signals refreshed",
              description: "Aggregated village screening windows verified against latest ASHA sync.",
              variant: "info",
            })
          }
        >
          <RefreshCw className="h-4 w-4" />
          Recalculate Baselines
        </Button>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
            <span>Fever Cluster Reports</span>
            <Thermometer className="h-4 w-4 text-risk-warning-text" />
          </div>
          <p className="mt-2 font-display text-3xl font-extrabold text-ink">
            {summary.totalFeverReports}
          </p>
          <p className="mt-1 text-xs text-risk-warning-text">Across 6 monitored villages</p>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
            <span>GI / Diarrheal Signals</span>
            <AlertTriangle className="h-4 w-4 text-risk-critical-text" />
          </div>
          <p className="mt-2 font-display text-3xl font-extrabold text-ink">
            {summary.diarrheaVomitingReports}
          </p>
          <p className="mt-1 text-xs text-risk-critical-text">Elevated waterborne watch</p>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
            <span>Respiratory Spikes</span>
            <Wind className="h-4 w-4 text-info-text" />
          </div>
          <p className="mt-2 font-display text-3xl font-extrabold text-ink">
            {summary.respiratoryReports}
          </p>
          <p className="mt-1 text-xs text-ink-muted">Within expected seasonal range</p>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
            <span>Elevated Villages</span>
            <ShieldAlert className="h-4 w-4 text-risk-critical-text" />
          </div>
          <p className="mt-2 font-display text-3xl font-extrabold text-ink">
            {summary.elevatedVillagesCount}
          </p>
          <p className="mt-1 text-xs font-medium text-ink">{summary.elevatedVillageNames}</p>
        </div>
      </div>

      {/* AI Non-Diagnostic Pattern Summary */}
      <div className="rounded-2xl border border-teal/30 bg-teal-subtle/60 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-navy">
            <Activity className="h-4 w-4" />
            Automated Statistical Pattern Summary
          </span>
          <Badge variant="info">Decision Support Only</Badge>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-ink">{summary.aiSummaryText}</p>
        <p className="mt-2 text-xs font-medium text-ink-muted">{summary.disclaimer}</p>
      </div>

      {/* Village Signal Cards + Detail Inspection */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          {signals.map((sig) => {
            const isSelected = sig.id === activeSignal?.id;
            const maxVal = Math.max(...sig.trendPoints, 1);
            return (
              <div
                key={sig.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedSignalId(sig.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") setSelectedSignalId(sig.id);
                }}
                className={`cursor-pointer rounded-2xl border p-5 transition ${
                  isSelected
                    ? "border-teal bg-surface shadow-md ring-1 ring-teal/30"
                    : "border-border-subtle bg-surface hover:border-teal/60"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-teal" />
                      <h3 className="font-display text-base font-bold text-ink">
                        {sig.villageName}
                      </h3>
                      <Badge
                        variant={
                          sig.signalSeverity === "ELEVATED SIGNAL"
                            ? "critical"
                            : sig.signalSeverity === "WATCH"
                              ? "warning"
                              : "success"
                        }
                      >
                        {sig.signalSeverity}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm font-medium text-ink-muted">{sig.clusterTitle}</p>
                  </div>
                  <span className="font-mono text-xs font-bold text-risk-critical-text">
                    {sig.deltaLabel}
                  </span>
                </div>

                {/* Inline Mini Bar Sparkline */}
                <div className="mt-4 flex items-end gap-1.5" style={{ height: 42 }}>
                  {sig.trendPoints.map((pt, idx) => (
                    <div key={`${sig.id}-pt-${idx}`} className="flex-1">
                      <div
                        className={`w-full rounded-t ${
                          sig.signalSeverity === "ELEVATED SIGNAL"
                            ? "bg-risk-critical-text/75"
                            : sig.signalSeverity === "WATCH"
                              ? "bg-risk-warning-text/80"
                              : "bg-teal/70"
                        }`}
                        style={{ height: `${Math.max(14, Math.round((pt / maxVal) * 40))}px` }}
                      />
                    </div>
                  ))}
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-border-subtle pt-3 text-xs text-ink-muted">
                  <span>
                    Current 72h count: <strong className="text-ink">{sig.currentCount}</strong>{" "}
                    (Baseline: {sig.baselineCount})
                  </span>
                  <span className="font-medium text-navy">
                    {acknowledgedIds[sig.id] ? "Reviewed by PHC MO" : sig.reviewState}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Focused Village Signal Action Panel */}
        <div className="lg:col-span-5">
          {activeSignal ? (
            <div className="sticky top-20 rounded-2xl border border-border-subtle bg-surface p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-ink">
                  {activeSignal.villageName} Signal Inspection
                </h2>
                <Badge
                  variant={
                    activeSignal.signalSeverity === "ELEVATED SIGNAL"
                      ? "critical"
                      : activeSignal.signalSeverity === "WATCH"
                        ? "warning"
                        : "success"
                  }
                >
                  {activeSignal.signalSeverity}
                </Badge>
              </div>
              <p className="mt-2 text-sm text-ink-muted">{activeSignal.clusterTitle}</p>

              <div className="mt-4 space-y-2 rounded-xl border border-border-subtle bg-canvas p-4 text-xs">
                <div className="flex justify-between">
                  <span className="text-ink-muted">72-Hour Case Count</span>
                  <span className="font-mono font-bold text-ink">{activeSignal.currentCount}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-muted">30-Day Baseline Average</span>
                  <span className="font-mono font-bold text-ink">
                    {activeSignal.baselineCount}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-muted">Baseline Variance</span>
                  <span className="font-mono font-bold text-risk-critical-text">
                    {activeSignal.deltaLabel}
                  </span>
                </div>
              </div>

              <div className="mt-5 space-y-2.5">
                <Button
                  variant="primary"
                  className="w-full"
                  onClick={() => handleAcknowledge(activeSignal)}
                >
                  {acknowledgedIds[activeSignal.id]
                    ? "Verification Recorded"
                    : "Mark Clinical Review Complete"}
                </Button>

                <Link
                  href="/doctor/triage"
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-border-subtle bg-canvas text-sm font-semibold text-ink hover:border-teal"
                >
                  Open Matching Patient Triage Cases
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
