"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  ClipboardCheck,
  RefreshCw,
  ShieldAlert,
  Stethoscope,
  Users,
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
  EmptyState,
  ScreeningRiskBadge,
  StatCard,
} from "@/components/ui";
import { getPortalService } from "@/services";
import type { DoctorOverviewData } from "@/types/portal";

/**
 * Interactive Doctor Overview dashboard backed by PortalService.
 */
export function DoctorOverviewView() {
  const [data, setData] = React.useState<DoctorOverviewData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadOverview = React.useCallback(async (forceFresh = false) => {
    if (!forceFresh) {
      setLoading(true);
    }
    setError(null);
    try {
      const service = getPortalService();
      if (forceFresh) {
        service.clearCache?.();
      }
      const result = await service.getDoctorOverview();
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load doctor overview.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadOverview(false);
    const service = getPortalService();
    if (service.mode !== "api") return;
    const intervalId = window.setInterval(() => {
      void loadOverview(true);
    }, 5_000);
    return () => window.clearInterval(intervalId);
  }, [loadOverview]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-xl border border-border-subtle bg-surface"
            />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <AlertBanner
        variant="critical"
        title="Unable to load clinical overview"
        description={error ?? "Unexpected error loading overview metrics."}
        action={
          <Button variant="secondary" size="sm" onClick={() => void loadOverview(true)}>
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
              PHC Clinical Overview
            </h1>
            <Badge variant={data.dataSourceMode === "mock" ? "navy" : "teal"}>
              {data.dataSourceMode === "mock"
                ? "Synthetic Demo Data Active"
                : "Live Backend API"}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-ink-secondary">
            SwasthSetu is a screening and referral-support platform, not a diagnostic system.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/doctor/triage"
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal px-3.5 py-2 text-sm font-semibold text-white hover:bg-teal-hover transition-colors"
          >
            Open Triage Queue
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Button variant="outline" size="sm" onClick={() => void loadOverview(true)}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          label="Total Screened (Synthetic Cohort)"
          value={data.kpis.totalScreened}
          helperText="Synced field households & individuals"
          icon={<Users className="h-5 w-5" />}
          accent="navy"
        />
        <StatCard
          label="Critical Red Alerts"
          value={data.kpis.criticalCount}
          helperText={`${data.kpis.newHighRiskCount} newly synced alert(s)`}
          icon={<ShieldAlert className="h-5 w-5" />}
          accent="critical"
        />
        <StatCard
          label="High-Risk Prompt Review"
          value={data.kpis.awaitingReviewCount}
          helperText="Referrals in NEW status awaiting clinical review"
          icon={<AlertTriangle className="h-5 w-5" />}
          accent="warning"
        />
        <StatCard
          label="Referred Cases"
          value={data.kpis.referredCount}
          helperText="Active PHC / District referrals"
          icon={<Stethoscope className="h-5 w-5" />}
          accent="teal"
        />
        <StatCard
          label="Follow-Ups Due"
          value={data.kpis.followUpDueCount}
          helperText="Scheduled rechecks by ASHA worker"
          icon={<CalendarClock className="h-5 w-5" />}
          accent="warning"
        />
        <StatCard
          label="Treated Cases"
          value={data.referralCounts.TREATED}
          helperText="Completed clinical management in this cohort"
          icon={<ClipboardCheck className="h-5 w-5" />}
          accent="normal"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Critical & High-Risk Cases Feed */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div>
              <CardTitle>Priority High-Risk Screening Feed</CardTitle>
              <CardDescription>
                Sorted by rule-evaluated severity (RED & ORANGE first). No diagnosis is implied.
              </CardDescription>
            </div>
            <Link
              href="/doctor/triage"
              className="text-sm font-medium text-teal hover:underline"
            >
              View full queue
            </Link>
          </CardHeader>
          <CardContent>
            {data.recentCriticalCases.length === 0 ? (
              <EmptyState
                title="No high-risk alerts pending"
                description="All synced screenings are currently routine or resolved."
              />
            ) : (
              <div className="divide-y divide-border-subtle">
                {data.recentCriticalCases.map((patient) => (
                  <div
                    key={patient.id}
                    className="flex flex-col gap-2 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/doctor/patients/${patient.id}`}
                          className="font-semibold text-ink hover:text-teal hover:underline"
                        >
                          {patient.fullName}
                        </Link>
                        <span className="text-xs text-ink-secondary">
                          {patient.ageSummary} • {patient.villageName}
                        </span>
                        {patient.isNewSyncAlert ? (
                          <Badge variant="critical">NEW</Badge>
                        ) : null}
                      </div>
                      <ScreeningRiskBadge
                        level={patient.latestScreeningRiskLevel}
                        reason={patient.latestReasons[0]}
                      />
                      <p className="text-xs text-ink-muted">
                        Vitals: {patient.latestVitalsSummary} • ASHA: {patient.assignedAshaName}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Link
                        href={`/doctor/patients/${patient.id}`}
                        className="rounded-lg border border-border-strong bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-muted transition-colors"
                      >
                        Review Case
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Village Concerns & Referral Status Summary */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Village-Level Risk Signals</CardTitle>
              <CardDescription>
                Prioritize clinical attention across assigned villages
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {data.villageConcerns.map((v) => (
                <div
                  key={v.villageId}
                  className="rounded-lg border border-border-subtle bg-canvas/50 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/doctor/triage?villageId=${v.villageId}`}
                      className="font-semibold text-sm text-ink hover:text-teal hover:underline"
                    >
                      {v.villageName}
                    </Link>
                    <div className="flex items-center gap-1.5">
                      {v.criticalCount > 0 ? (
                        <Badge variant="critical">{v.criticalCount} Critical</Badge>
                      ) : null}
                      {v.warningCount > 0 ? (
                        <Badge variant="warning">{v.warningCount} Review</Badge>
                      ) : null}
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-ink-secondary">{v.topSignal}</p>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Referral Pipeline</CardTitle>
              <CardDescription>Current case transition states</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {(
                [
                  ["NEW", "Awaiting Review", "critical"],
                  ["REVIEWED", "Reviewed by Doctor", "info"],
                  ["REFERRED", "Referred to PHC / CHC", "warning"],
                  ["TREATED", "Treated", "success"],
                ] as const
              ).map(([status, label, variant]) => (
                <div key={status} className="flex items-center justify-between py-1">
                  <span className="text-ink-secondary">{label}</span>
                  <Badge variant={variant}>{data.referralCounts[status]}</Badge>
                </div>
              ))}
              <div className="pt-2">
                <Link
                  href="/doctor/referrals"
                  className="text-xs font-semibold text-teal hover:underline"
                >
                  Manage referral transitions →
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
