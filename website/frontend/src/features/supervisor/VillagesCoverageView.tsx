"use client";

import * as React from "react";
import { Building2, RefreshCw } from "lucide-react";
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  RiskBadge,
} from "@/components/ui";
import { getPortalService } from "@/services";
import type {
  PortalAshaWorkerRecord,
  PortalDoctorAssignment,
  PortalResponseTask,
  PortalVillageSummary,
} from "@/types/portal";

export interface VillagesCoverageViewProps {
  initialVillageId?: string;
  mode?: "villages" | "coverage";
}

/**
 * Village Status Directory + Drill-down Drawer/Panel + Coverage Targets breakdown.
 * Strictly aggregate counts; never exposes individual patient records to Supervisors.
 */
export function VillagesCoverageView({
  initialVillageId = "",
  mode = "villages",
}: VillagesCoverageViewProps) {
  const [villages, setVillages] = React.useState<PortalVillageSummary[]>([]);
  const [selectedVillageId, setSelectedVillageId] = React.useState(initialVillageId);
  const [detail, setDetail] = React.useState<{
    village: PortalVillageSummary;
    ashaWorkers: PortalAshaWorkerRecord[];
    assignments: PortalDoctorAssignment[];
    tasks: PortalResponseTask[];
  } | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadVillages = React.useCallback(async (forceFresh = false) => {
    if (!forceFresh) {
      setLoading(true);
    }
    setError(null);
    try {
      const service = getPortalService();
      if (forceFresh) {
        service.clearCache?.();
      }
      const list = await service.listVillages();
      setVillages(list);
      const firstId = selectedVillageId || list[0]?.id || "";
      if (firstId) {
        setSelectedVillageId(firstId);
        const det = await service.getVillageDetail(firstId);
        setDetail(det);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load village summaries.");
    } finally {
      setLoading(false);
    }
  }, [selectedVillageId]);

  React.useEffect(() => {
    void loadVillages(false);
    const service = getPortalService();
    if (service.mode !== "api") return;
    const intervalId = window.setInterval(() => {
      void loadVillages(true);
    }, 5_000);
    return () => window.clearInterval(intervalId);
  }, [loadVillages]);

  const handleSelectVillage = async (villageId: string) => {
    setSelectedVillageId(villageId);
    const det = await getPortalService().getVillageDetail(villageId);
    setDetail(det);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-ink">
            {mode === "coverage"
              ? "Village Screening Coverage & Targets"
              : "Villages Operational Monitoring"}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {mode === "coverage"
              ? "Track household screening coverage against 85% block target and risk tier distribution."
              : "Inspect village health status, assigned ASHA sync status, doctor visits, and open tasks."}
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => void loadVillages(true)}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      {error ? (
        <AlertBanner variant="critical" title="Error loading villages" description={error} />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left column: Village Cards */}
        <div className="space-y-3 lg:col-span-1">
          {loading ? (
            <div className="h-44 animate-pulse rounded-xl bg-surface-muted" />
          ) : (
            villages.map((v) => {
              const pct = Math.round(
                (v.screenedHouseholds / Math.max(1, v.totalHouseholds)) * 100
              );
              const selected = v.id === selectedVillageId;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => void handleSelectVillage(v.id)}
                  className={`w-full text-left rounded-xl border p-4 transition-colors space-y-2 ${
                    selected
                      ? "border-teal bg-teal-subtle/30 shadow-xs"
                      : "border-border-subtle bg-surface hover:border-border-strong"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-ink flex items-center gap-1.5">
                      <Building2 className="h-4 w-4 text-teal" />
                      {v.name}
                    </span>
                    <RiskBadge level={v.status} />
                  </div>
                  <p className="text-xs text-ink-secondary">
                    {v.phcName} • Coverage: <strong>{pct}%</strong> ({v.screenedHouseholds}/
                    {v.totalHouseholds} HH)
                  </p>
                  <div className="h-1.5 w-full rounded-full bg-surface-muted overflow-hidden">
                    <div
                      className={`h-full ${pct >= 85 ? "bg-risk-normal-text" : "bg-teal"}`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Right column: Selected Village Aggregate Detail */}
        <div className="lg:col-span-2">
          {!detail ? (
            <EmptyState
              title="Select a village"
              description="Choose a village on the left to inspect operational metrics and tasks."
            />
          ) : (
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle>{detail.village.name} — Operational Profile</CardTitle>
                    <CardDescription>
                      PHC: {detail.village.phcName} • Est. Population:{" "}
                      {detail.village.estimatedPopulation.toLocaleString("en-IN")} • Assigned Doctor:{" "}
                      {detail.village.assignedDoctorName}
                    </CardDescription>
                  </div>
                  <RiskBadge level={detail.village.status} />
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Risk Tier Breakdown Bars */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    7-Day Risk Distribution ({detail.village.totalVisits7d} Total Visits)
                  </p>
                  <div className="grid grid-cols-4 gap-2 text-center">
                    <div className="rounded-lg border border-border-subtle bg-canvas p-2.5">
                      <p className="text-[11px] text-ink-muted">GREEN</p>
                      <p className="text-lg font-bold text-risk-normal-text">
                        {detail.village.greenCount}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border-subtle bg-canvas p-2.5">
                      <p className="text-[11px] text-ink-muted">AMBER</p>
                      <p className="text-lg font-bold text-risk-warning-text">
                        {detail.village.amberCount}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border-subtle bg-canvas p-2.5">
                      <p className="text-[11px] text-ink-muted">ORANGE</p>
                      <p className="text-lg font-bold text-risk-warning-text">
                        {detail.village.orangeCount}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border-subtle bg-canvas p-2.5">
                      <p className="text-[11px] text-ink-muted">RED</p>
                      <p className="text-lg font-bold text-risk-critical-text">
                        {detail.village.redCount}
                      </p>
                    </div>
                  </div>
                </div>

                {/* ASHA Workers in this Village */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    Assigned ASHA Workers ({detail.ashaWorkers.length})
                  </p>
                  {detail.ashaWorkers.map((w) => (
                    <div
                      key={w.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-subtle bg-canvas/50 px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-ink">{w.fullName}</span> ({w.workerCode})
                        <p className="text-ink-secondary">
                          Visits/wk: {w.visitsThisWeek} • Pending sync: {w.pendingSyncCount}
                        </p>
                      </div>
                      <Badge variant={w.syncWarning3PlusDays ? "critical" : "success"}>
                        {w.syncWarning3PlusDays
                          ? `${w.daysSinceLastSync}d unsynced warning`
                          : `Synced ${w.daysSinceLastSync}d ago`}
                      </Badge>
                    </div>
                  ))}
                </div>

                {/* Assignments & Open Tasks */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                      Doctor Assignments ({detail.assignments.length})
                    </p>
                    {detail.assignments.length === 0 ? (
                      <p className="text-xs text-ink-muted">No scheduled visits.</p>
                    ) : (
                      detail.assignments.map((a) => (
                        <div
                          key={a.id}
                          className="rounded-lg border border-border-subtle p-2.5 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-semibold">{a.doctorName}</span>
                            <Badge variant="info">{a.scheduledDate}</Badge>
                          </div>
                          <p className="text-ink-secondary">{a.reason}</p>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                      Response Tasks ({detail.tasks.length})
                    </p>
                    {detail.tasks.length === 0 ? (
                      <p className="text-xs text-ink-muted">No active response tasks.</p>
                    ) : (
                      detail.tasks.map((t) => (
                        <div
                          key={t.id}
                          className="rounded-lg border border-border-subtle p-2.5 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold">{t.title}</span>
                            <Badge variant="warning">{t.status}</Badge>
                          </div>
                          <p className="text-ink-secondary">Due {t.deadlineDate}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
