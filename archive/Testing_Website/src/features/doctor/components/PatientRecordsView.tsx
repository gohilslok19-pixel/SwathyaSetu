"use client";

import * as React from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { Badge, Button, EmptyState, RiskBadge } from "@/components/ui";
import type { ClinicalCaseRecord } from "@/types/domain";

export interface PatientRecordsViewProps {
  records: ClinicalCaseRecord[];
}

export function PatientRecordsView({ records }: PatientRecordsViewProps) {
  const [query, setQuery] = React.useState("");
  const [villageFilter, setVillageFilter] = React.useState("");
  const [riskFilter, setRiskFilter] = React.useState("");
  const [viewMode, setViewMode] = React.useState<"table" | "loading" | "empty">("table");

  const villages = React.useMemo(
    () => Array.from(new Set(records.map((r) => r.villageName))),
    [records]
  );

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((r) => {
      if (
        q &&
        !r.patientName.toLowerCase().includes(q) &&
        !r.householdCode.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (villageFilter && r.villageName !== villageFilter) return false;
      if (riskFilter && r.riskLevel !== riskFilter) return false;
      return true;
    });
  }, [records, query, villageFilter, riskFilter]);

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
            Patient Records
          </h1>
          <p className="text-sm text-ink-secondary">
            Search and review authorized patient screening records for assigned PHC villages.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-medium text-ink-muted">View State:</span>
          {(["table", "loading", "empty"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setViewMode(mode)}
              className={`rounded-full px-3 py-1 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                viewMode === mode
                  ? "bg-teal-subtle text-navy"
                  : "border border-border-subtle bg-surface text-ink-secondary hover:bg-surface-muted"
              }`}
            >
              {mode === "table" ? "Records" : mode}
            </button>
          ))}
        </div>
      </section>

      <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-border-subtle bg-surface p-4">
        <div className="relative flex-1 min-w-[230px]">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by patient name or household ID..."
            className="w-full rounded-full border border-border-subtle bg-canvas pl-10 pr-4 py-2 text-sm text-ink focus:bg-surface focus:border-teal focus:outline-none"
          />
        </div>
        <select
          value={villageFilter}
          onChange={(e) => setVillageFilter(e.target.value)}
          className="rounded-full border border-border-subtle bg-surface px-4 py-2 text-sm text-ink"
        >
          <option value="">All Villages</option>
          {villages.map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>
        <select
          value={riskFilter}
          onChange={(e) => setRiskFilter(e.target.value)}
          className="rounded-full border border-border-subtle bg-surface px-4 py-2 text-sm text-ink"
        >
          <option value="">All Risk Levels</option>
          <option value="CRITICAL">Critical</option>
          <option value="WARNING">High Risk / Warning</option>
          <option value="NORMAL">Normal</option>
        </select>
      </section>

      {viewMode === "loading" ? (
        <section className="space-y-3 rounded-2xl border border-border-subtle bg-surface p-6">
          <div className="h-5 w-48 animate-pulse rounded bg-surface-muted" />
          <div className="h-12 w-full animate-pulse rounded bg-surface-muted" />
          <div className="h-12 w-full animate-pulse rounded bg-surface-muted" />
          <div className="h-12 w-full animate-pulse rounded bg-surface-muted" />
        </section>
      ) : viewMode === "empty" || filtered.length === 0 ? (
        <EmptyState
          variant="empty"
          title="No matching patient records"
          description="Try clearing your village or risk filter, or verify that the ASHA worker has synchronized recent screenings."
          action={
            <Button
              size="sm"
              onClick={() => {
                setQuery("");
                setVillageFilter("");
                setRiskFilter("");
                setViewMode("table");
              }}
            >
              Reset Filters
            </Button>
          }
        />
      ) : (
        <section className="overflow-hidden rounded-2xl border border-border-subtle bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="border-b border-border-subtle bg-canvas text-xs font-semibold text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Patient Name</th>
                  <th className="px-4 py-3">Age / Gender</th>
                  <th className="px-4 py-3">Village &amp; Household</th>
                  <th className="px-4 py-3">Category Tags</th>
                  <th className="px-4 py-3">Latest Risk</th>
                  <th className="px-4 py-3">Last Screening</th>
                  <th className="px-4 py-3">Follow-up Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle text-sm">
                {filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-canvas">
                    <td className="px-4 py-3.5 font-semibold text-ink">{r.patientName}</td>
                    <td className="px-4 py-3.5 text-ink">
                      {r.ageLabel} · {r.genderLabel}
                    </td>
                    <td className="px-4 py-3.5 text-ink">
                      {r.villageName} · {r.householdCode}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant="neutral">{r.category}</Badge>
                    </td>
                    <td className="px-4 py-3.5">
                      <RiskBadge level={r.riskLevel} />
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-ink-muted tabular-nums">
                      {r.lastVisitLabel}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium text-ink">
                      {r.followUpStatusLabel}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Link
                        href={`/doctor/patients/${r.id}`}
                        className="inline-flex items-center rounded-lg bg-teal px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-hover"
                      >
                        View Profile
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <footer className="border-t border-border-subtle px-4 py-3 text-xs text-ink-muted tabular-nums">
            Showing {filtered.length} authorized records
          </footer>
        </section>
      )}
    </div>
  );
}
