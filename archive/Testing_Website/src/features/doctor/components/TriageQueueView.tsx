"use client";

import * as React from "react";
import Link from "next/link";
import { Search, X } from "lucide-react";
import { Badge, Button, RiskBadge, useToast } from "@/components/ui";
import type { ClinicalCaseRecord } from "@/types/domain";

export interface TriageQueueViewProps {
  initialCases: ClinicalCaseRecord[];
}

export function TriageQueueView({ initialCases }: TriageQueueViewProps) {
  const { toast } = useToast();
  const [cases, setCases] = React.useState<ClinicalCaseRecord[]>(initialCases);
  const [query, setQuery] = React.useState("");
  const [villageFilter, setVillageFilter] = React.useState("");
  const [categoryFilter, setCategoryFilter] = React.useState("");
  const [riskChip, setRiskChip] = React.useState<"ALL" | "CRITICAL" | "WARNING" | "NEW">("ALL");
  const [selectedCase, setSelectedCase] = React.useState<ClinicalCaseRecord | null>(null);

  const villages = React.useMemo(
    () => Array.from(new Set(cases.map((c) => c.villageName))),
    [cases]
  );
  const categories = React.useMemo(
    () => Array.from(new Set(cases.map((c) => c.category))),
    [cases]
  );

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return cases.filter((c) => {
      if (q && !c.patientName.toLowerCase().includes(q) && !c.householdCode.toLowerCase().includes(q)) {
        return false;
      }
      if (villageFilter && c.villageName !== villageFilter) return false;
      if (categoryFilter && c.category !== categoryFilter) return false;
      if (riskChip === "CRITICAL" && c.riskLevel !== "CRITICAL") return false;
      if (riskChip === "WARNING" && c.riskLevel !== "WARNING") return false;
      if (riskChip === "NEW" && !c.isNewAlert) return false;
      return true;
    });
  }, [cases, query, villageFilter, categoryFilter, riskChip]);

  const updateDrawerReferral = (
    targetId: string,
    nextStatus: "REVIEWED" | "REFERRED",
    toastMsg: string
  ) => {
    setCases((prev) =>
      prev.map((item) =>
        item.id === targetId
          ? {
              ...item,
              referralStatus: nextStatus,
              isNewAlert: false,
              followUpStatusLabel:
                nextStatus === "REVIEWED" ? "Under Review" : "Referred to PHC",
            }
          : item
      )
    );
    setSelectedCase((prev) =>
      prev && prev.id === targetId
        ? { ...prev, referralStatus: nextStatus, isNewAlert: false }
        : prev
    );
    toast({ title: toastMsg, variant: "success" });
  };

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">Triage Queue</h1>
          <p className="text-sm text-ink-secondary">
            Review patients requiring medical attention. Critical and newly synchronized cases appear
            first.
          </p>
        </div>
        <span className="rounded-full border border-border-subtle bg-surface px-3 py-1 text-xs font-medium text-ink-muted">
          Sorted by: Severity &amp; Sync Time
        </span>
      </section>

      {/* 4 Summary KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-border-subtle bg-surface p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-ink-muted">Critical</p>
            <p className="mt-1 font-display text-3xl font-bold text-[#D93636] tabular-nums">
              {cases.filter((c) => c.riskLevel === "CRITICAL").length}
            </p>
          </div>
          <Badge variant="critical">Immediate action</Badge>
        </div>
        <div className="rounded-2xl border border-border-subtle bg-surface p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-ink-muted">High Risk / Warning</p>
            <p className="mt-1 font-display text-3xl font-bold text-ink tabular-nums">
              {cases.filter((c) => c.riskLevel === "WARNING").length}
            </p>
          </div>
          <Badge variant="warning">Needs review</Badge>
        </div>
        <div className="rounded-2xl border border-border-subtle bg-surface p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-ink-muted">Awaiting Review</p>
            <p className="mt-1 font-display text-3xl font-bold text-ink tabular-nums">
              {cases.filter((c) => c.referralStatus === "NEW").length}
            </p>
          </div>
          <Badge variant="teal">Queue active</Badge>
        </div>
        <div className="rounded-2xl border border-border-subtle bg-surface p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-ink-muted">New Alerts</p>
            <p className="mt-1 font-display text-3xl font-bold text-ink tabular-nums">
              {cases.filter((c) => c.isNewAlert).length}
            </p>
          </div>
          <Badge variant="info">Synced today</Badge>
        </div>
      </section>

      {/* Filters */}
      <section className="rounded-2xl border border-border-subtle bg-surface p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search patient name or household ID..."
              className="w-full rounded-full border border-border-subtle bg-canvas pl-10 pr-4 py-2 text-sm text-ink placeholder:text-ink-muted focus:bg-surface focus:border-teal focus:outline-none"
            />
          </div>
          <select
            value={villageFilter}
            onChange={(e) => setVillageFilter(e.target.value)}
            aria-label="Filter by village"
            className="rounded-full border border-border-subtle bg-surface px-4 py-2 text-sm text-ink"
          >
            <option value="">All Villages ({villages.length})</option>
            {villages.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="rounded-full border border-border-subtle bg-surface px-4 py-2 text-sm text-ink"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-ink-muted">Risk Filter:</span>
          {[
            { id: "ALL", label: `All (${cases.length})` },
            { id: "CRITICAL", label: `Critical (${cases.filter((c) => c.riskLevel === "CRITICAL").length})` },
            { id: "WARNING", label: `High Risk (${cases.filter((c) => c.riskLevel === "WARNING").length})` },
            { id: "NEW", label: `New Alerts (${cases.filter((c) => c.isNewAlert).length})` },
          ].map((chip) => {
            const active = riskChip === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setRiskChip(chip.id as typeof riskChip)}
                className={`rounded-full px-3.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-teal-subtle text-navy"
                    : "bg-surface-muted text-ink-secondary hover:text-ink"
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Interactive Queue Table */}
      <section className="overflow-hidden rounded-2xl border border-border-subtle bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="border-b border-border-subtle bg-canvas">
              <tr className="text-xs font-semibold text-ink-muted">
                <th className="px-4 py-3">Patient</th>
                <th className="px-4 py-3">Village</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Risk</th>
                <th className="px-4 py-3">Risk Reason</th>
                <th className="px-4 py-3">Key Vitals</th>
                <th className="px-4 py-3">ASHA Worker</th>
                <th className="px-4 py-3">Referral Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle text-sm">
              {filtered.map((item) => (
                <tr
                  key={item.id}
                  className={
                    item.riskLevel === "CRITICAL"
                      ? "bg-risk-critical-bg/20 hover:bg-canvas"
                      : "hover:bg-canvas"
                  }
                >
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-ink">{item.patientName}</span>
                      {item.isNewAlert ? <Badge variant="info">NEW</Badge> : null}
                    </div>
                    <p className="text-xs text-ink-muted">
                      {item.ageLabel} · {item.genderLabel} · {item.syncedAtLabel}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 text-ink">{item.villageName}</td>
                  <td className="px-4 py-3.5 text-xs text-ink">{item.category}</td>
                  <td className="px-4 py-3.5">
                    <RiskBadge level={item.riskLevel} />
                  </td>
                  <td className="px-4 py-3.5 text-xs text-ink max-w-[220px]">{item.riskReason}</td>
                  <td className="px-4 py-3.5 font-mono text-xs text-ink tabular-nums">
                    {item.bp !== "N/A" ? `${item.bp} · ` : `${item.tempF} · `}SpO2 {item.spo2}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-ink">{item.ashaName}</td>
                  <td className="px-4 py-3.5 text-xs font-medium text-ink-secondary">
                    {item.referralStatus}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <Button
                      size="sm"
                      variant={item.riskLevel === "CRITICAL" ? "primary" : "outline"}
                      onClick={() => setSelectedCase(item)}
                    >
                      Review Case
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <footer className="border-t border-border-subtle px-4 py-3 text-xs text-ink-muted tabular-nums">
          Showing {filtered.length} of {cases.length} synchronized triage records
        </footer>
      </section>

      {/* Review Case Side Drawer */}
      {selectedCase ? (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-ink/40"
            onClick={() => setSelectedCase(null)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-full max-w-lg flex-col justify-between border-l border-border-subtle bg-surface shadow-2xl">
            <div className="space-y-5 overflow-y-auto p-6">
              <header className="flex items-start justify-between border-b border-border-subtle pb-4">
                <div className="space-y-1">
                  <RiskBadge level={selectedCase.riskLevel} />
                  <h2 className="font-display text-xl font-bold text-ink">
                    {selectedCase.patientName}
                  </h2>
                  <p className="text-xs text-ink-muted">
                    {selectedCase.ageLabel} · {selectedCase.genderLabel} ·{" "}
                    {selectedCase.villageName} · ASHA {selectedCase.ashaName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCase(null)}
                  aria-label="Close review drawer"
                  className="rounded-full border border-border-subtle p-1.5 text-ink-muted hover:bg-surface-muted cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </header>

              <div className="grid grid-cols-3 gap-3 rounded-xl bg-canvas p-4">
                <div>
                  <span className="block text-[11px] font-semibold text-ink-muted">Blood Pressure</span>
                  <span className="font-mono text-xs font-semibold text-risk-critical-text tabular-nums">
                    {selectedCase.bp}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] font-semibold text-ink-muted">SpO2</span>
                  <span className="font-mono text-xs font-semibold text-ink tabular-nums">
                    {selectedCase.spo2}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] font-semibold text-ink-muted">Temperature</span>
                  <span className="font-mono text-xs font-semibold text-ink tabular-nums">
                    {selectedCase.tempF}
                  </span>
                </div>
              </div>

              <div className="space-y-1">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  Rule-Based Risk Reason
                </h3>
                <p className="text-sm text-ink">{selectedCase.clinicalSummary}</p>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  Previous Screening Comparison
                </h3>
                <div className="flex items-center justify-between rounded-xl border border-border-subtle p-3 text-xs">
                  <span className="text-ink-muted">{selectedCase.lastVisitLabel} · Prior Check</span>
                  <span className="font-mono font-medium text-ink tabular-nums">
                    {selectedCase.visits[1]?.vitalsLine ?? "Baseline recorded"}
                  </span>
                </div>
              </div>
            </div>

            <footer className="space-y-2 border-t border-border-subtle bg-surface p-5">
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="primary"
                  onClick={() =>
                    updateDrawerReferral(selectedCase.id, "REVIEWED", "Case marked as Reviewed")
                  }
                >
                  Mark Reviewed
                </Button>
                <Button
                  variant="outline"
                  onClick={() =>
                    updateDrawerReferral(selectedCase.id, "REFERRED", "PHC Referral created")
                  }
                >
                  Create Referral
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/doctor/advice"
                  className="inline-flex h-10 items-center justify-center rounded-xl border border-border-subtle text-sm font-medium text-ink hover:bg-surface-muted"
                >
                  Send Advice
                </Link>
                <Link
                  href={`/doctor/patients/${selectedCase.id}`}
                  className="inline-flex h-10 items-center justify-center rounded-xl bg-surface-muted text-sm font-semibold text-ink hover:bg-border-subtle"
                >
                  View Full Profile
                </Link>
              </div>
            </footer>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
