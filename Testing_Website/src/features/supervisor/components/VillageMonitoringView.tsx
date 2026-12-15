"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, MapPin, Search, Users } from "lucide-react";
import { Badge } from "@/components/ui";
import type { VillageOperationalRecord, VillageOperationalStatus } from "@/types/domain";

export interface VillageMonitoringViewProps {
  villages: VillageOperationalRecord[];
}

export function VillageMonitoringView({ villages }: VillageMonitoringViewProps) {
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"ALL" | VillageOperationalStatus>("ALL");

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return villages.filter((v) => {
      const matchStatus = statusFilter === "ALL" || v.status === statusFilter;
      const matchQuery =
        !q ||
        v.name.toLowerCase().includes(q) ||
        v.phcName.toLowerCase().includes(q) ||
        v.assignedDoctor.toLowerCase().includes(q);
      return matchStatus && matchQuery;
    });
  }, [villages, search, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-ink">
            Village Health &amp; Coverage Monitoring
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Operational comparison across PHC catchments to identify coverage gaps and dispatch
            medical support.
          </p>
        </div>

        <Link
          href="/supervisor/coverage"
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-border-subtle bg-surface px-4 text-sm font-semibold text-ink hover:border-teal"
        >
          View Block Coverage Targets
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          {(["ALL", "Critical", "Needs Attention", "Normal"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                statusFilter === st
                  ? "bg-navy text-white"
                  : "bg-canvas text-ink-muted hover:text-ink"
              }`}
            >
              {st === "ALL" ? `All Villages (${villages.length})` : st}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search village, PHC, doctor..."
            className="h-9 w-full rounded-xl border border-border-subtle bg-canvas pl-9 pr-3 text-xs text-ink outline-none focus:border-teal"
          />
        </div>
      </div>

      {/* Village Cards */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((v) => (
          <div
            key={v.id}
            className="flex flex-col justify-between rounded-2xl border border-border-subtle bg-surface p-5 shadow-sm transition hover:border-teal"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-teal" />
                    <h2 className="font-display text-lg font-bold text-ink">{v.name}</h2>
                  </div>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {v.phcName} • MO: {v.assignedDoctor}
                  </p>
                </div>
                <Badge
                  variant={
                    v.status === "Critical"
                      ? "critical"
                      : v.status === "Needs Attention"
                        ? "warning"
                        : "success"
                  }
                >
                  {v.status}
                </Badge>
              </div>

              {v.statusNote ? (
                <div className="mt-3 rounded-xl border border-border-subtle bg-canvas p-2.5 text-xs font-medium text-ink">
                  {v.statusNote}
                </div>
              ) : null}

              <div className="mt-4 space-y-2.5">
                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="text-ink-muted">Household Coverage</span>
                    <span className="font-mono font-bold text-ink">
                      {v.screenedHouseholds}/{v.totalHouseholds} ({v.coveragePct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-canvas">
                    <div
                      className="h-full rounded-full bg-teal"
                      style={{ width: `${v.coveragePct}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-xl bg-canvas p-3 text-center text-xs">
                  <div>
                    <p className="text-[11px] text-ink-muted">ASHAs</p>
                    <p className="mt-0.5 font-mono font-bold text-ink">{v.ashaCount}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-ink-muted">Week Volume</p>
                    <p className="mt-0.5 font-mono font-bold text-ink">{v.screeningsThisWeek}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-ink-muted">High-Risk</p>
                    <p className="mt-0.5 font-mono font-bold text-risk-critical-text">
                      {v.highRiskCount}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-border-subtle pt-3 text-xs">
              <span className="inline-flex items-center gap-1 text-ink-muted">
                <Users className="h-3.5 w-3.5" />
                Sync: {v.lastSyncLabel}
              </span>
              <Link
                href={`/supervisor/villages/${v.id}`}
                className="inline-flex items-center gap-1 font-semibold text-teal hover:underline"
              >
                Open Village Detail
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
