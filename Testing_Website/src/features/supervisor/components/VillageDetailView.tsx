"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, CalendarCheck, Hospital, MapPin, ShieldAlert, Users } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, useToast } from "@/components/ui";
import type { VillageOperationalRecord } from "@/types/domain";

export interface VillageDetailViewProps {
  village: VillageOperationalRecord;
}

export function VillageDetailView({ village }: VillageDetailViewProps) {
  const { toast } = useToast();

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/supervisor/villages"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Village Monitoring
        </Link>

        <div className="mt-3 flex flex-col justify-between gap-4 rounded-2xl border border-border-subtle bg-surface p-6 shadow-sm sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <MapPin className="h-5 w-5 text-teal" />
              <h1 className="font-display text-2xl font-extrabold text-ink">{village.name}</h1>
              <Badge
                variant={
                  village.status === "Critical"
                    ? "critical"
                    : village.status === "Needs Attention"
                      ? "warning"
                      : "success"
                }
              >
                {village.status}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-ink-muted">
              {village.phcName} • Assigned Medical Officer: {village.assignedDoctor} •{" "}
              {village.ashaCount} Field ASHA Workers
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/supervisor/assignments"
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-teal px-4 text-sm font-semibold text-white hover:bg-teal-hover"
            >
              <Hospital className="h-4 w-4" />
              Schedule Doctor Outreach
            </Link>
            <Button
              variant="outline"
              onClick={() =>
                toast({
                  title: `Sync reminder sent to ${village.name} team`,
                  description: "ASHA devices notified to upload buffered records once online.",
                  variant: "info",
                })
              }
            >
              Ping Field Team
            </Button>
          </div>
        </div>
      </div>

      {/* Aggregate KPI strip */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-sm">
          <p className="text-xs font-semibold text-ink-muted">Household Coverage</p>
          <p className="mt-1.5 font-display text-2xl font-extrabold text-ink">
            {village.coveragePct}%
          </p>
          <p className="text-xs text-ink-muted">
            {village.screenedHouseholds} of {village.totalHouseholds} homes
          </p>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-sm">
          <p className="text-xs font-semibold text-ink-muted">Screenings This Week</p>
          <p className="mt-1.5 font-display text-2xl font-extrabold text-ink">
            {village.screeningsThisWeek}
          </p>
          <p className="text-xs text-ink-muted">Weekly target: {village.weeklyTarget}</p>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-sm">
          <p className="text-xs font-semibold text-ink-muted">Aggregate High-Risk</p>
          <p className="mt-1.5 font-display text-2xl font-extrabold text-risk-critical-text">
            {village.highRiskCount}
          </p>
          <p className="text-xs text-ink-muted">Routed to PHC Doctor queue</p>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-sm">
          <p className="text-xs font-semibold text-ink-muted">Last Sync Received</p>
          <p className="mt-1.5 font-display text-lg font-bold text-ink">
            {village.lastSyncLabel}
          </p>
          <p className="text-xs text-ink-muted">Next camp: {village.upcomingCamp}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Cohort Screening Coverage</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {village.categoryCoverage.map((item) => (
                <div key={item.label}>
                  <div className="mb-1 flex items-center justify-between text-xs font-semibold">
                    <span className="text-ink">{item.label}</span>
                    <span className="font-mono text-ink-muted">
                      {item.pct}% ({item.detail})
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-canvas">
                    <div
                      className={`h-full rounded-full ${
                        item.tone === "warning" ? "bg-risk-warning-text" : "bg-teal"
                      }`}
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 flex items-center justify-between rounded-xl border border-border-subtle bg-canvas p-3 text-xs text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <CalendarCheck className="h-4 w-4 text-teal" />
                Last Doctor Visit:{" "}
                <strong className="text-ink">{village.lastDoctorVisit}</strong>
              </span>
              <Link
                href="/supervisor/asha-workers"
                className="inline-flex items-center gap-1 font-semibold text-teal hover:underline"
              >
                <Users className="h-3.5 w-3.5" />
                Inspect Village ASHAs
              </Link>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Operational &amp; Surveillance Flags</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {village.villageAlerts.length === 0 ? (
                <p className="text-sm text-ink-muted">
                  No active operational alerts for {village.name}.
                </p>
              ) : (
                village.villageAlerts.map((alert) => (
                  <div
                    key={alert.id}
                    className="rounded-xl border border-border-subtle bg-canvas p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                        <ShieldAlert className="h-4 w-4 text-risk-warning-text" />
                        {alert.title}
                      </span>
                      <Badge
                        variant={
                          alert.tone === "critical"
                            ? "critical"
                            : alert.tone === "warning"
                              ? "warning"
                              : "neutral"
                        }
                      >
                        {alert.badge}
                      </Badge>
                    </div>
                    <p className="mt-1.5 text-xs text-ink-muted">{alert.description}</p>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
