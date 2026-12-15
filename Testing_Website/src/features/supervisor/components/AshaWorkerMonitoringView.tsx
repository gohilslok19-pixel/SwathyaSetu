"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2, CloudOff, RefreshCw, Search, ShieldCheck } from "lucide-react";
import { Badge, Button, useToast } from "@/components/ui";
import type { AshaWorkerOperationalRecord } from "@/types/domain";

export interface AshaWorkerMonitoringViewProps {
  workers: AshaWorkerOperationalRecord[];
}

export function AshaWorkerMonitoringView({ workers }: AshaWorkerMonitoringViewProps) {
  const { toast } = useToast();
  const [search, setSearch] = React.useState("");
  const [syncFilter, setSyncFilter] = React.useState<"ALL" | "Synced" | "Pending" | "Lag">("ALL");

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return workers.filter((w) => {
      const matchSync = syncFilter === "ALL" || w.syncState === syncFilter;
      const matchQuery =
        !q ||
        w.fullName.toLowerCase().includes(q) ||
        w.villageName.toLowerCase().includes(q) ||
        w.workerCode.toLowerCase().includes(q);
      return matchSync && matchQuery;
    });
  }, [workers, search, syncFilter]);

  const supportNeededCount = workers.filter((w) => w.syncState === "Lag").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-ink">
            ASHA Field Sync &amp; Support Monitoring
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Supportive tracking of offline mobile sync queues and connectivity assistance across
            village ASHAs (non-punitive view).
          </p>
        </div>

        <Button
          variant="outline"
          onClick={() =>
            toast({
              title: "Offline sync health checked",
              description: `${supportNeededCount} ASHA device(s) flagged for network sync assistance.`,
              variant: "info",
            })
          }
        >
          <RefreshCw className="h-4 w-4" />
          Check Sync Heartbeats
        </Button>
      </div>

      {/* Supportive Guidance Banner */}
      <div className="flex items-start gap-3 rounded-2xl border border-teal/30 bg-teal-subtle/70 p-4 text-xs text-navy">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          <strong>Support-First Policy:</strong> Devices showing sync lag typically operate in low
          4G coverage pockets. Supervisors use this queue to schedule sub-centre Wi-Fi sync visits or
          check app updates.
        </span>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          {(["ALL", "Synced", "Pending", "Lag"] as const).map((state) => (
            <button
              key={state}
              type="button"
              onClick={() => setSyncFilter(state)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                syncFilter === state
                  ? "bg-navy text-white"
                  : "bg-canvas text-ink-muted hover:text-ink"
              }`}
            >
              {state === "ALL" ? `All Workers (${workers.length})` : `Sync: ${state}`}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ASHA name, code, village..."
            className="h-9 w-full rounded-xl border border-border-subtle bg-canvas pl-9 pr-3 text-xs text-ink outline-none focus:border-teal"
          />
        </div>
      </div>

      {/* Workers Table */}
      <div className="overflow-hidden rounded-2xl border border-border-subtle bg-surface shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border-subtle bg-canvas text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              <tr>
                <th className="px-5 py-3.5">ASHA Worker</th>
                <th className="px-5 py-3.5">Village / PHC</th>
                <th className="px-5 py-3.5">Week Screenings</th>
                <th className="px-5 py-3.5">Offline Sync State</th>
                <th className="px-5 py-3.5">Pending Records</th>
                <th className="px-5 py-3.5">Operational Status</th>
                <th className="px-5 py-3.5 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {filtered.map((w) => (
                <tr key={w.id} className="hover:bg-canvas/70">
                  <td className="px-5 py-4">
                    <Link
                      href={`/supervisor/asha-workers/${w.id}`}
                      className="font-semibold text-ink hover:text-teal hover:underline"
                    >
                      {w.fullName}
                    </Link>
                    <div className="font-mono text-xs text-ink-muted">
                      {w.workerCode} • App {w.appVersion}
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <div className="font-medium text-ink">{w.villageName}</div>
                    <div className="text-xs text-ink-muted">{w.phcName}</div>
                  </td>
                  <td className="px-5 py-4 font-mono text-xs text-ink">
                    {w.screeningsThisWeek} ({w.coveragePct}% target)
                  </td>
                  <td className="px-5 py-4">
                    <Badge
                      variant={
                        w.syncState === "Synced"
                          ? "success"
                          : w.syncState === "Pending"
                            ? "warning"
                            : "critical"
                      }
                    >
                      {w.syncState}
                    </Badge>
                    <div className="mt-1 text-[11px] text-ink-muted">{w.lastSyncLabel}</div>
                  </td>
                  <td className="px-5 py-4 font-mono text-xs">
                    {w.pendingRecords > 0 ? (
                      <span className="inline-flex items-center gap-1 font-bold text-risk-warning-text">
                        <CloudOff className="h-3.5 w-3.5" />
                        {w.pendingRecords} queued
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-teal">
                        <CheckCircle2 className="h-3.5 w-3.5" />0 pending
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <Badge variant={w.accountStatus === "Active" ? "info" : "warning"}>
                      {w.accountStatus}
                    </Badge>
                  </td>
                  <td className="px-5 py-4 text-right">
                    <Link
                      href={`/supervisor/asha-workers/${w.id}`}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-border-subtle px-2.5 text-xs font-semibold text-ink hover:border-teal"
                    >
                      Inspect
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
