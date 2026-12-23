"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Building2,
  ClipboardList,
  RefreshCw,
  ShieldAlert,
  Users,
  WifiOff,
} from "lucide-react";
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  RiskBadge,
  StatCard,
} from "@/components/ui";
import { getPortalService } from "@/services";
import type { SupervisorOverviewData } from "@/types/portal";

/**
 * Block / ANM Supervisor operational overview dashboard.
 * Uses strictly de-identified aggregate metrics across villages and ASHA sync health.
 */
export function SupervisorOverviewView() {
  const [data, setData] = React.useState<SupervisorOverviewData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadData = React.useCallback(async (forceFresh = false) => {
    if (!forceFresh) {
      setLoading(true);
    }
    setError(null);
    try {
      const service = getPortalService();
      if (forceFresh) {
        service.clearCache?.();
      }
      const overview = await service.getSupervisorOverview();
      setData(overview);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load supervisor overview.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadData(false);
    const service = getPortalService();
    if (service.mode !== "api") return;
    const intervalId = window.setInterval(() => {
      void loadData(true);
    }, 5_000);
    return () => window.clearInterval(intervalId);
  }, [loadData]);

  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, idx) => (
          <div
            key={idx}
            className="h-28 animate-pulse rounded-xl border border-border-subtle bg-surface"
          />
        ))}
      </div>
    );
  }

  if (error || !data) {
    return (
      <AlertBanner
        variant="critical"
        title="Unable to load block supervisor overview"
        description={error ?? "Unexpected error."}
        action={
          <Button variant="secondary" size="sm" onClick={() => void loadData(true)}>
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-ink">
              Block Operations Overview
            </h1>
            <Badge variant={data.dataSourceMode === "mock" ? "navy" : "teal"}>
              {data.dataSourceMode === "mock" ? "Synthetic Block Data" : "Live Backend API"}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-ink-secondary">
            Aggregate village coverage, ASHA sync reliability, and outbreak response coordination. Patient names remain restricted.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/supervisor/outbreak-response"
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal px-3.5 py-2 text-sm font-semibold text-white hover:bg-teal-hover transition-colors"
          >
            Response Tasks
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Button variant="outline" size="sm" onClick={() => void loadData(true)}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>
      </div>

      {/* 8 Block Operational KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Assigned Villages"
          value={data.kpis.villagesCount}
          helperText="Across block PHC catchment"
          icon={<Building2 className="h-5 w-5" />}
          accent="navy"
        />
        <StatCard
          label="Visits This Week"
          value={data.kpis.visitsThisWeek}
          helperText="Synced field screenings"
          icon={<Activity className="h-5 w-5" />}
          accent="teal"
        />
        <StatCard
          label="High-Risk Aggregate"
          value={data.kpis.highRiskCount}
          helperText="ORANGE + RED screenings"
          icon={<ShieldAlert className="h-5 w-5" />}
          accent="critical"
        />
        <StatCard
          label="Unsynced 3+ Days"
          value={data.kpis.unsyncedDevicesCount}
          helperText="ASHA devices requiring follow-up"
          icon={<WifiOff className="h-5 w-5" />}
          accent="warning"
        />
        <StatCard
          label="Household Coverage"
          value={`${data.kpis.householdCoveragePct}%`}
          helperText="Block target benchmark"
          icon={<Building2 className="h-5 w-5" />}
          accent="normal"
        />
        <StatCard
          label="Active ASHA Workers"
          value={data.kpis.activeAshaCount}
          helperText="Assigned field staff"
          icon={<Users className="h-5 w-5" />}
          accent="navy"
        />
        <StatCard
          label="Active Escalation Alerts"
          value={data.kpis.activeAlertsCount}
          helperText={`Threshold: ${data.escalationThresholdHours}h`}
          icon={<AlertTriangle className="h-5 w-5" />}
          accent="warning"
        />
        <StatCard
          label="Open Response Tasks"
          value={data.kpis.pendingResponseTasksCount}
          helperText="Camps, water tests & PHC escalations"
          icon={<ClipboardList className="h-5 w-5" />}
          accent="teal"
        />
      </div>

      {/* Village Status Grid + Escalation Watch */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div>
              <CardTitle>Village Operational Status Grid</CardTitle>
              <CardDescription>
                Aggregate risk tiers & coverage per village (de-identified)
              </CardDescription>
            </div>
            <Link
              href="/supervisor/villages"
              className="text-sm font-medium text-teal hover:underline"
            >
              Inspect villages →
            </Link>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            {data.villages.map((v) => {
              const covPct = Math.round(
                (v.screenedHouseholds / Math.max(1, v.totalHouseholds)) * 100
              );
              return (
                <Link
                  key={v.id}
                  href={`/supervisor/villages?villageId=${v.id}`}
                  className="block rounded-xl border border-border-subtle bg-canvas/50 p-4 hover:border-teal transition-colors space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-ink">{v.name}</h3>
                      <p className="text-xs text-ink-secondary">
                        Doctor: {v.assignedDoctorName} • ASHAs: {v.ashaCount}
                      </p>
                    </div>
                    <RiskBadge level={v.status} />
                  </div>
                  <p className="text-xs text-ink-secondary">{v.statusReason}</p>
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-ink-muted">Household coverage</span>
                      <span className="font-semibold text-ink">{covPct}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-surface-muted overflow-hidden">
                      <div
                        className="h-full bg-teal"
                        style={{ width: `${Math.min(100, covPct)}%` }}
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    <Badge variant="success">G: {v.greenCount}</Badge>
                    <Badge variant="warning">A: {v.amberCount}</Badge>
                    <Badge variant="warning">O: {v.orangeCount}</Badge>
                    <Badge variant="critical">R: {v.redCount}</Badge>
                  </div>
                </Link>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Alert Escalation Watch</CardTitle>
            <CardDescription>
              Triggers escalation beyond {data.escalationThresholdHours} hours unresolved
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.escalations.map((esc) => (
              <div
                key={esc.id}
                className="rounded-lg border border-border-subtle bg-canvas/50 p-3 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-ink">{esc.villageName}</span>
                  <Badge variant={esc.escalated ? "critical" : "warning"}>
                    {esc.alertAgeHours}h {esc.escalated ? "• ESCALATED" : ""}
                  </Badge>
                </div>
                <p className="text-xs text-ink-secondary">{esc.alertTitle}</p>
                <p className="text-[11px] text-ink-muted">Owner: {esc.ownerName}</p>
              </div>
            ))}
            <div className="pt-2">
              <Link
                href="/supervisor/outbreak-response"
                className="text-xs font-semibold text-teal hover:underline"
              >
                Configure threshold & manage tasks →
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
