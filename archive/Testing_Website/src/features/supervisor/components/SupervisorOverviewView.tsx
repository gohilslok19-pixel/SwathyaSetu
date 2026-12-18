"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Hospital,
  MapPin,
  Radio,
  ShieldAlert,
  Users,
} from "lucide-react";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import type { SupervisorOverviewData, VillageOperationalStatus } from "@/types/domain";

export interface SupervisorOverviewViewProps {
  supervisorName: string;
  data: SupervisorOverviewData;
}

function statusBadge(status: VillageOperationalStatus) {
  if (status === "Critical") return <Badge variant="critical">Critical</Badge>;
  if (status === "Needs Attention") return <Badge variant="warning">Needs Attention</Badge>;
  return <Badge variant="success">Normal</Badge>;
}

export function SupervisorOverviewView({ supervisorName, data }: SupervisorOverviewViewProps) {
  const maxDaily = Math.max(...data.dailyActivitySeries.map((d) => d.count), 1);

  const kpiCards = [
    {
      label: "Total Villages",
      value: data.kpis.totalVillages,
      sub: "PHC & sub-centre coverage",
      icon: <MapPin className="h-4 w-4 text-navy" />,
      bg: "bg-teal-subtle",
    },
    {
      label: "Active ASHA Workers",
      value: `${data.kpis.activeAshas} / ${data.kpis.totalAshas}`,
      sub: "Synced in past 24h",
      icon: <Users className="h-4 w-4 text-navy" />,
      bg: "bg-teal-subtle",
    },
    {
      label: "Screenings This Week",
      value: data.kpis.screeningsThisWeek.toLocaleString(),
      sub: data.reportingPeriod,
      icon: <Activity className="h-4 w-4 text-navy" />,
      bg: "bg-teal-subtle",
    },
    {
      label: "Flagged High-Risk",
      value: data.kpis.highRiskPatients,
      sub: "Aggregate village count",
      icon: <AlertTriangle className="h-4 w-4 text-risk-warning-text" />,
      bg: "bg-risk-warning-bg",
    },
    {
      label: "Active Response Alerts",
      value: data.kpis.activeResponseAlerts,
      sub: "Outbreak & camp dispatch",
      icon: <ShieldAlert className="h-4 w-4 text-risk-critical-text" />,
      bg: "bg-risk-critical-bg",
    },
    {
      label: "Block Coverage",
      value: `${data.kpis.villageCoveragePct}%`,
      sub: "Target: 85% monthly",
      icon: <ClipboardCheck className="h-4 w-4 text-navy" />,
      bg: "bg-teal-subtle",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Operational Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border-subtle bg-surface p-6 shadow-sm lg:flex-row lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-teal">
            <Building2 className="h-4 w-4" />
            <span>{data.blockName}</span>
            <span>•</span>
            <span>Supervisor: {supervisorName}</span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-ink">
            Block Operations &amp; Village Health Overview
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Supportive village screening coverage, offline ASHA sync health, and doctor outreach
            coordination (aggregate block metrics).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/supervisor/advisories"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-border-subtle bg-canvas px-4 text-sm font-semibold text-ink hover:border-teal"
          >
            <Radio className="h-4 w-4 text-teal" />
            Send Advisory
          </Link>
          <Link
            href="/supervisor/assignments"
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-teal px-4 text-sm font-semibold text-white hover:bg-teal-hover"
          >
            <Hospital className="h-4 w-4" />
            Assign Doctor Visit
          </Link>
        </div>
      </div>

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {kpiCards.map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-muted">{card.label}</span>
              <span className={`flex h-7 w-7 items-center justify-center rounded-lg ${card.bg}`}>
                {card.icon}
              </span>
            </div>
            <p className="mt-2 font-display text-2xl font-extrabold text-ink">{card.value}</p>
            <p className="mt-0.5 text-[11px] font-medium text-ink-muted">{card.sub}</p>
          </div>
        ))}
      </div>

      {/* Village Operational Status Grid + 7-day Sync Volume */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="rounded-2xl border border-border-subtle bg-surface shadow-sm xl:col-span-8">
          <div className="flex items-center justify-between border-b border-border-subtle px-5 py-4">
            <div>
              <h2 className="font-display text-base font-bold text-ink">
                Village Screening &amp; Operational Status
              </h2>
              <p className="text-xs text-ink-muted">
                Household progress and operational sync cadence across priority villages
              </p>
            </div>
            <Link
              href="/supervisor/villages"
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal hover:underline"
            >
              View All Villages
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border-subtle bg-canvas text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                <tr>
                  <th className="px-5 py-3">Village / PHC</th>
                  <th className="px-5 py-3">Households</th>
                  <th className="px-5 py-3">Weekly Volume</th>
                  <th className="px-5 py-3">Flagged</th>
                  <th className="px-5 py-3">Last Sync</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {data.villages.map((v) => (
                  <tr key={v.id} className="hover:bg-canvas/70">
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-ink">{v.name}</div>
                      <div className="text-xs text-ink-muted">
                        {v.phcName} • {v.ashaCount} ASHAs
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-mono text-xs font-semibold text-ink">
                        {v.screenedHouseholds}/{v.totalHouseholds} ({v.coveragePct}%)
                      </div>
                      <div className="mt-1 h-1.5 w-24 overflow-hidden rounded-full bg-canvas">
                        <div
                          className="h-full rounded-full bg-teal"
                          style={{ width: `${v.coveragePct}%` }}
                        />
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-ink">
                      {v.screeningsThisWeek} / {v.weeklyTarget}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs font-bold text-ink">
                      {v.highRiskCount}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-ink-muted">{v.lastSyncLabel}</td>
                    <td className="px-5 py-3.5">{statusBadge(v.status)}</td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        href={`/supervisor/villages/${v.id}`}
                        className="inline-flex h-8 items-center rounded-lg border border-border-subtle px-2.5 text-xs font-semibold text-ink hover:border-teal"
                      >
                        Details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Weekly Sync Chart + Activity Log */}
        <div className="space-y-6 xl:col-span-4">
          <Card>
            <CardHeader>
              <CardTitle>7-Day Block Screening Activity</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-end gap-2.5 pt-2" style={{ height: 155 }}>
                {data.dailyActivitySeries.map((day) => (
                  <div key={day.day} className="flex flex-1 flex-col items-center gap-1.5">
                    <span className="font-mono text-[10px] font-bold text-ink-muted">
                      {day.count}
                    </span>
                    <div
                      className="flex w-full items-end rounded-lg bg-canvas p-0.5"
                      style={{ height: 105 }}
                    >
                      <div
                        className={`w-full rounded-md ${
                          day.isLagDay ? "bg-risk-warning-text" : "bg-teal"
                        }`}
                        style={{
                          height: `${Math.max(10, Math.round((day.count / maxDaily) * 98))}px`,
                        }}
                      />
                    </div>
                    <span className="text-[11px] font-semibold text-ink-muted">{day.day}</span>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-xs text-ink-muted">
                Amber bars highlight lower field-sync days caused by local network blackouts.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Operational Sync &amp; Activity Feed</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {data.recentActivity.map((act) => (
                  <div
                    key={act.id}
                    className="flex items-start gap-2.5 rounded-xl border border-border-subtle bg-canvas p-3"
                  >
                    <span
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        act.tone === "critical"
                          ? "bg-risk-critical-text"
                          : act.tone === "warning"
                            ? "bg-risk-warning-text"
                            : act.tone === "normal"
                              ? "bg-teal"
                              : "bg-ink-muted"
                      }`}
                    />
                    <div>
                      <p className="text-xs font-medium text-ink">{act.message}</p>
                      <p className="mt-0.5 text-[11px] text-ink-muted">{act.meta}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Response Coordination Overview */}
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Active Block Response Coordination</CardTitle>
          <Link
            href="/supervisor/outbreak-response"
            className="text-xs font-semibold text-teal hover:underline"
          >
            Open Response Center
          </Link>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border-subtle bg-canvas text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                <tr>
                  <th className="px-4 py-2.5">Village</th>
                  <th className="px-4 py-2.5">Signal / Action Required</th>
                  <th className="px-4 py-2.5">Priority</th>
                  <th className="px-4 py-2.5">Assigned Owner</th>
                  <th className="px-4 py-2.5">Target Window</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {data.responseOverview.map((row) => (
                  <tr key={row.id}>
                    <td className="px-4 py-3 font-semibold text-ink">{row.village}</td>
                    <td className="px-4 py-3 text-ink">{row.issue}</td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          row.priority === "Critical"
                            ? "critical"
                            : row.priority === "High"
                              ? "warning"
                              : "info"
                        }
                      >
                        {row.priority}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-muted">{row.owner}</td>
                    <td className="px-4 py-3 text-xs">
                      <span
                        className={
                          row.overdue ? "font-semibold text-risk-critical-text" : "text-ink-muted"
                        }
                      >
                        {row.due}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-navy">
                        <CheckCircle2 className="h-3.5 w-3.5 text-teal" />
                        {row.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
