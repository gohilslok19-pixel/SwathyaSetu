"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, Baby, HeartHandshake, MapPin, ShieldAlert } from "lucide-react";
import { Badge, RiskBadge } from "@/components/ui";
import type { ClinicalCaseRecord } from "@/types/domain";

export interface WatchlistViewProps {
  cases: ClinicalCaseRecord[];
}

export function WatchlistView({ cases }: WatchlistViewProps) {
  const [segment, setSegment] = React.useState<"ALL" | "MATERNAL" | "CHILD">("ALL");

  const watchlistCases = React.useMemo(() => {
    return cases.filter((c) => {
      if (segment === "MATERNAL") return c.isPregnant;
      if (segment === "CHILD") return c.isChildUnder5;
      return c.isPregnant || c.isChildUnder5;
    });
  }, [cases, segment]);

  const highRiskMaternal = cases.filter((c) => c.isPregnant && c.riskLevel !== "NORMAL").length;
  const highRiskChild = cases.filter((c) => c.isChildUnder5 && c.riskLevel !== "NORMAL").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-ink">
            Maternal &amp; Child Priority Watchlist
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            High-priority antenatal (ANC) mothers and under-5 pediatric nutrition/respiratory
            follow-up cohorts across PHC Rampur.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-border-subtle bg-surface p-1">
          <button
            type="button"
            onClick={() => setSegment("ALL")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              segment === "ALL" ? "bg-teal text-white" : "text-ink-muted hover:text-ink"
            }`}
          >
            All Cohorts
          </button>
          <button
            type="button"
            onClick={() => setSegment("MATERNAL")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              segment === "MATERNAL" ? "bg-teal text-white" : "text-ink-muted hover:text-ink"
            }`}
          >
            High-Risk ANC
          </button>
          <button
            type="button"
            onClick={() => setSegment("CHILD")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              segment === "CHILD" ? "bg-teal text-white" : "text-ink-muted hover:text-ink"
            }`}
          >
            Child &lt; 5 yrs
          </button>
        </div>
      </div>

      {/* Cohort Summary Banners */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex items-center justify-between rounded-2xl border border-border-subtle bg-surface p-5 shadow-sm">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-risk-critical-bg text-risk-critical-text">
              <HeartHandshake className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-ink">
                High-Risk Antenatal (ANC) Mothers
              </h2>
              <p className="text-xs text-ink-muted">
                Flagged for gestational hypertension, severe anemia, or missed ANC checks
              </p>
            </div>
          </div>
          <span className="font-display text-2xl font-extrabold text-risk-critical-text">
            {highRiskMaternal}
          </span>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-border-subtle bg-surface p-5 shadow-sm">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-risk-warning-bg text-risk-warning-text">
              <Baby className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-ink">
                Under-5 Child Health Watchlist
              </h2>
              <p className="text-xs text-ink-muted">
                Pediatric fever, SpO2 monitoring, and SAM/MAM weight growth alerts
              </p>
            </div>
          </div>
          <span className="font-display text-2xl font-extrabold text-risk-warning-text">
            {highRiskChild}
          </span>
        </div>
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {watchlistCases.map((item) => (
          <div
            key={item.id}
            className="flex flex-col justify-between rounded-2xl border border-border-subtle bg-surface p-5 shadow-sm transition hover:border-teal"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-base font-bold text-ink">
                      {item.patientName}
                    </h3>
                    <RiskBadge level={item.riskLevel} />
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">
                    {item.ageLabel} • {item.category}
                    {item.gestationWeeks ? ` • ${item.gestationWeeks} Weeks Gestation` : ""}
                  </p>
                </div>
                <Badge variant={item.isPregnant ? "info" : "warning"}>
                  {item.isPregnant ? "ANC Cohort" : "Child < 5"}
                </Badge>
              </div>

              <div className="mt-4 rounded-xl border border-border-subtle bg-canvas p-3 text-xs">
                <div className="flex items-start gap-2 font-medium text-ink">
                  <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-risk-critical-text" />
                  <span>{item.riskReason}</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-3 font-mono text-[11px] text-ink-muted">
                  <span>BP: {item.bp}</span>
                  <span>SpO2: {item.spo2}</span>
                  {item.hb ? <span>Hb: {item.hb}</span> : null}
                  {item.weightTrendLabel ? <span>Weight: {item.weightTrendLabel}</span> : null}
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-border-subtle pt-3 text-xs">
              <div className="flex items-center gap-1.5 text-ink-muted">
                <MapPin className="h-3.5 w-3.5 text-teal" />
                <span>
                  {item.villageName} • {item.ashaName}
                </span>
              </div>
              <Link
                href={`/doctor/patients/${item.id}`}
                className="inline-flex items-center gap-1 font-semibold text-teal hover:underline"
              >
                Open Patient Profile
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
