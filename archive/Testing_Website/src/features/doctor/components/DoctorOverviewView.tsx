"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Hospital,
  ShieldAlert,
  Users,
} from "lucide-react";
import { Badge, Button, RiskBadge, useToast } from "@/components/ui";
import type { ClinicalCaseRecord, DoctorOverviewData } from "@/types/domain";

export interface DoctorOverviewViewProps {
  doctorName: string;
  facilityName: string;
  data: DoctorOverviewData;
}

export function DoctorOverviewView({
  doctorName,
  facilityName,
  data,
}: DoctorOverviewViewProps) {
  const { toast } = useToast();
  const [cases, setCases] = React.useState<ClinicalCaseRecord[]>(data.criticalQueue);

  const handleQuickReview = (caseItem: ClinicalCaseRecord) => {
    setCases((prev) =>
      prev.map((c) =>
        c.id === caseItem.id ? { ...c, referralStatus: "REVIEWED", followUpStatusLabel: "Under Doctor Review" } : c
      )
    );
    toast({
      title: `Reviewed ${caseItem.patientName}`,
      description: "Marked as reviewed in clinical queue (audit log updated).",
      variant: "success",
    });
  };

  const kpiCards = [
    {
      label: "Total Screened",
      value: data.kpis.totalScreened.toLocaleString(),
      sub: "+12% vs last wk",
      subTone: "text-teal",
      iconBg: "bg-teal-subtle text-navy",
      icon: <Users className="h-4 w-4" />,
    },
    {
      label: "New High-Risk",
      value: data.kpis.newHighRisk,
      sub: "+5 since yesterday",
      subTone: "text-risk-warning-text",
      iconBg: "bg-risk-warning-bg text-risk-warning-text",
      icon: <AlertTriangle className="h-4 w-4" />,
    },
    {
      label: "Critical Cases",
      value: data.kpis.criticalCases,
      sub: "Immediate triage",
      subTone: "text-risk-critical-text",
      iconBg: "bg-risk-critical-bg text-risk-critical-text",
      icon: <ShieldAlert className="h-4 w-4" />,
    },
    {
      label: "Awaiting Review",
      value: data.kpis.awaitingReview,
      sub: "Avg wait 2h 15m",
      subTone: "text-ink-muted",
      iconBg: "bg-risk-warning-bg text-risk-warning-text",
      icon: <ClipboardCheck className="h-4 w-4" />,
    },
    {
      label: "Referred Patients",
      value: data.kpis.referredPatients,
      sub: `${data.kpis.phcConfirmed} confirmed at PHC`,
      subTone: "text-info-text",
      iconBg: "bg-info-bg text-info-text",
      icon: <Hospital className="h-4 w-4" />,
    },
    {
      label: "Follow-ups Due",
      value: data.kpis.followUpsDue,
      sub: "Due within 48 hrs",
      subTone: "text-ink-muted",
      iconBg: "bg-teal-subtle text-navy",
      icon: <CalendarClock className="h-4 w-4" />,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Greeting & Role Context */}
      <section className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="teal">PHC MEDICAL OFFICER · {facilityName.toUpperCase()}</Badge>
            <span className="font-mono text-xs text-ink-muted tabular-nums">Mon, 14 Dec 2026</span>
          </div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
            Good Morning, {doctorName}
          </h1>
          <p className="text-sm text-ink-secondary">
            {data.kpis.criticalCases} critical screening cases require medical review across 14
            synchronized villages.
          </p>
        </div>

        <Badge variant="neutral">Synthetic demo data · Screening support only</Badge>
      </section>

      {/* 6 Clinical KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {kpiCards.map((card) => (
          <article
            key={card.label}
            className="flex flex-col justify-between gap-2 rounded-2xl border border-border-subtle bg-surface p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-ink-muted">{card.label}</span>
              <span className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${card.iconBg}`}>
                {card.icon}
              </span>
            </div>
            <p className="font-display text-3xl font-bold text-ink tabular-nums">{card.value}</p>
            <p className={`text-xs font-medium ${card.subTone}`}>{card.sub}</p>
          </article>
        ))}
      </section>

      {/* Main Clinical Workspace */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* Critical Cases Panel (8 cols) */}
        <section className="xl:col-span-8 rounded-2xl border border-border-subtle bg-surface p-5 space-y-4">
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-ink">
                Critical Cases Requiring Attention
              </h2>
              <p className="text-xs text-ink-muted">
                Sorted by clinical risk severity and synchronization time
              </p>
            </div>
            <Link
              href="/doctor/triage"
              className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:bg-surface-muted transition-colors"
            >
              <span>Open Full Triage Queue</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </header>

          <div className="space-y-3">
            {cases.map((item) => (
              <article
                key={item.id}
                className="rounded-xl border border-border-subtle bg-surface p-4 space-y-3 hover:border-[#D93636]/40 transition-colors"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/doctor/patients/${item.id}`}
                      className="font-display text-base font-semibold text-ink hover:text-teal hover:underline"
                    >
                      {item.patientName}
                    </Link>
                    <span className="text-xs text-ink-muted">
                      {item.ageLabel} · {item.genderLabel} · {item.villageName}
                    </span>
                    <Badge variant="neutral">{item.category}</Badge>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {item.isNewAlert ? <Badge variant="info">NEW</Badge> : null}
                    <RiskBadge level={item.riskLevel} />
                  </div>
                </div>

                <p className="text-sm text-ink">{item.clinicalSummary}</p>

                <div className="grid grid-cols-2 gap-3 rounded-xl bg-canvas p-3 sm:grid-cols-4">
                  <div>
                    <span className="block text-[11px] font-semibold text-ink-muted">
                      {item.bp !== "N/A" ? "Blood Pressure" : "Temperature"}
                    </span>
                    <span className="font-mono text-xs font-semibold text-risk-critical-text tabular-nums">
                      {item.bp !== "N/A" ? item.bp : item.tempF}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] font-semibold text-ink-muted">SpO2</span>
                    <span className="font-mono text-xs font-semibold text-ink tabular-nums">
                      {item.spo2}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] font-semibold text-ink-muted">ASHA Worker</span>
                    <span className="text-xs text-ink">{item.ashaName}</span>
                  </div>
                  <div>
                    <span className="block text-[11px] font-semibold text-ink-muted">Synced</span>
                    <span className="font-mono text-xs text-ink-muted tabular-nums">
                      {item.syncedAtLabel}
                    </span>
                  </div>
                </div>

                <footer className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="text-xs text-ink-muted">
                    Referral Status:{" "}
                    <strong className="text-ink">
                      {item.referralStatus} · {item.followUpStatusLabel}
                    </strong>
                  </span>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/doctor/patients/${item.id}`}
                      className="inline-flex h-8 items-center rounded-lg border border-border-subtle px-3 text-xs font-semibold text-ink hover:bg-surface-muted"
                    >
                      Patient Profile
                    </Link>
                    <Button
                      size="sm"
                      variant={item.referralStatus === "REVIEWED" ? "outline" : "primary"}
                      onClick={() => handleQuickReview(item)}
                    >
                      {item.referralStatus === "REVIEWED" ? "Reviewed ✓" : "Review Case"}
                    </Button>
                  </div>
                </footer>
              </article>
            ))}
          </div>
        </section>

        {/* Right Column: Signals + Activity (4 cols) */}
        <div className="xl:col-span-4 space-y-6">
          <section className="rounded-2xl border border-border-subtle bg-surface p-5 space-y-4">
            <header className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold text-ink">
                  Village Health Signals
                </h2>
                <p className="text-xs text-ink-muted">7-day screening signal summary</p>
              </div>
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-teal-subtle text-navy">
                <Activity className="h-4 w-4" aria-hidden="true" />
              </span>
            </header>

            <div className="divide-y divide-border-subtle">
              {data.signals.map((sig) => (
                <div key={sig.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-ink">{sig.villageName}</p>
                    <p className="text-xs text-ink-muted">{sig.deltaLabel}</p>
                  </div>
                  <Badge variant={sig.signalSeverity === "ELEVATED SIGNAL" ? "critical" : "warning"}>
                    {sig.currentCount} cases
                  </Badge>
                </div>
              ))}
            </div>

            <Link
              href="/doctor/outbreak-insights"
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-teal-subtle py-2 text-xs font-semibold text-navy hover:bg-teal-subtle/70"
            >
              <span>Inspect Outbreak Insights</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </section>

          <section className="rounded-2xl border border-border-subtle bg-surface p-5 space-y-4">
            <h2 className="font-display text-lg font-semibold text-ink">Recent Sync Activity</h2>
            <ul className="space-y-3">
              {data.recentActivities.map((act) => (
                <li key={act.id} className="flex items-start gap-2.5">
                  <CheckCircle2
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      act.tone === "critical"
                        ? "text-[#D93636]"
                        : act.tone === "warning"
                          ? "text-[#F2A900]"
                          : "text-teal"
                    }`}
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-xs font-medium text-ink">{act.title}</p>
                    <p className="text-[11px] text-ink-muted">{act.meta}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
