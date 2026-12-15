"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Hospital,
  MapPin,
  Search,
  Send,
  UserCheck,
} from "lucide-react";
import { Badge, Button, RiskBadge, useToast, type BadgeVariant } from "@/components/ui";
import type { ClinicalCaseRecord, ReferralStatus } from "@/types/domain";

export interface ReferralWorkflowViewProps {
  initialCases: ClinicalCaseRecord[];
}

const STATUS_BADGE: Record<ReferralStatus, { label: string; variant: BadgeVariant }> = {
  NEW: { label: "Awaiting Review", variant: "critical" },
  REVIEWED: { label: "Under Review", variant: "warning" },
  REFERRED: { label: "Referred to PHC", variant: "info" },
  TREATED: { label: "Treated & Closed", variant: "success" },
};

function getStatusBadge(status: ReferralStatus) {
  const cfg = STATUS_BADGE[status];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function ReferralWorkflowView({ initialCases }: ReferralWorkflowViewProps) {
  const { toast } = useToast();
  const [cases, setCases] = React.useState<ClinicalCaseRecord[]>(initialCases);
  const [statusFilter, setStatusFilter] = React.useState<"ALL" | ReferralStatus>("ALL");
  const [search, setSearch] = React.useState("");

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return cases.filter((c) => {
      const matchStatus = statusFilter === "ALL" || c.referralStatus === statusFilter;
      const matchQuery =
        !q ||
        c.patientName.toLowerCase().includes(q) ||
        c.villageName.toLowerCase().includes(q) ||
        c.ashaName.toLowerCase().includes(q);
      return matchStatus && matchQuery;
    });
  }, [cases, statusFilter, search]);

  const counts = React.useMemo(
    () => ({
      newCount: cases.filter((c) => c.referralStatus === "NEW").length,
      reviewedCount: cases.filter((c) => c.referralStatus === "REVIEWED").length,
      referredCount: cases.filter((c) => c.referralStatus === "REFERRED").length,
      treatedCount: cases.filter((c) => c.referralStatus === "TREATED").length,
    }),
    [cases]
  );

  const updateReferralStatus = (item: ClinicalCaseRecord, nextStatus: ReferralStatus) => {
    const labelMap: Record<ReferralStatus, string> = {
      NEW: "Pending Triage",
      REVIEWED: "Reviewed by Medical Officer",
      REFERRED: "Referred to PHC Rampur",
      TREATED: "Treated — Follow-up Complete",
    };

    setCases((prev) =>
      prev.map((c) =>
        c.id === item.id
          ? { ...c, referralStatus: nextStatus, followUpStatusLabel: labelMap[nextStatus] }
          : c
      )
    );
    toast({
      title: `${item.patientName}: ${nextStatus}`,
      description: `Referral state updated to "${labelMap[nextStatus]}".`,
      variant: "success",
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-ink">
            PHC Referral Management
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Coordinate ASHA-escalated high-risk patients from initial triage review through PHC
            arrival and treatment completion.
          </p>
        </div>
        <Link
          href="/doctor/advice"
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-teal px-4 text-sm font-semibold text-white hover:bg-teal-hover"
        >
          <Send className="h-4 w-4" />
          Send ASHA Instructions
        </Link>
      </div>

      {/* Stage summary pills */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setStatusFilter("NEW")}
          className={`rounded-2xl border p-4 text-left transition ${
            statusFilter === "NEW"
              ? "border-risk-critical-text bg-risk-critical-bg/40"
              : "border-border-subtle bg-surface hover:border-teal"
          }`}
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            1. New Escalations
          </p>
          <p className="mt-1.5 font-display text-2xl font-extrabold text-ink">
            {counts.newCount}
          </p>
          <p className="mt-0.5 text-xs text-risk-critical-text">Needs initial review</p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter("REVIEWED")}
          className={`rounded-2xl border p-4 text-left transition ${
            statusFilter === "REVIEWED"
              ? "border-risk-warning-text bg-risk-warning-bg/50"
              : "border-border-subtle bg-surface hover:border-teal"
          }`}
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            2. Under Review
          </p>
          <p className="mt-1.5 font-display text-2xl font-extrabold text-ink">
            {counts.reviewedCount}
          </p>
          <p className="mt-0.5 text-xs text-risk-warning-text">Awaiting PHC routing</p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter("REFERRED")}
          className={`rounded-2xl border p-4 text-left transition ${
            statusFilter === "REFERRED"
              ? "border-info-text bg-info-bg/50"
              : "border-border-subtle bg-surface hover:border-teal"
          }`}
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            3. Referred to PHC
          </p>
          <p className="mt-1.5 font-display text-2xl font-extrabold text-ink">
            {counts.referredCount}
          </p>
          <p className="mt-0.5 text-xs text-info-text">In transit / scheduled</p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter("TREATED")}
          className={`rounded-2xl border p-4 text-left transition ${
            statusFilter === "TREATED"
              ? "border-teal bg-teal-subtle"
              : "border-border-subtle bg-surface hover:border-teal"
          }`}
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            4. Treated
          </p>
          <p className="mt-1.5 font-display text-2xl font-extrabold text-ink">
            {counts.treatedCount}
          </p>
          <p className="mt-0.5 text-xs text-teal">Closed with follow-up</p>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          {(["ALL", "NEW", "REVIEWED", "REFERRED", "TREATED"] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                statusFilter === status
                  ? "bg-navy text-white"
                  : "bg-canvas text-ink-muted hover:text-ink"
              }`}
            >
              {status === "ALL" ? `All Referrals (${cases.length})` : status}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter patient, village, ASHA..."
            className="h-9 w-full rounded-xl border border-border-subtle bg-canvas pl-9 pr-3 text-xs text-ink outline-none focus:border-teal"
          />
        </div>
      </div>

      {/* Referral List */}
      <div className="overflow-hidden rounded-2xl border border-border-subtle bg-surface shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border-subtle bg-canvas text-xs font-semibold uppercase tracking-wider text-ink-muted">
              <tr>
                <th className="px-5 py-3.5">Patient &amp; Category</th>
                <th className="px-5 py-3.5">Village / ASHA</th>
                <th className="px-5 py-3.5">Risk &amp; Key Signal</th>
                <th className="px-5 py-3.5">Current Stage</th>
                <th className="px-5 py-3.5">Next Follow-Up</th>
                <th className="px-5 py-3.5 text-right">Workflow Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-sm text-ink-muted">
                    No referrals match the selected filter criteria.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-canvas/70">
                    <td className="px-5 py-4">
                      <Link
                        href={`/doctor/patients/${item.id}`}
                        className="font-semibold text-ink hover:text-teal hover:underline"
                      >
                        {item.patientName}
                      </Link>
                      <div className="mt-0.5 text-xs text-ink-muted">
                        {item.ageLabel} • {item.category}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-ink">
                        <MapPin className="h-3.5 w-3.5 text-teal" />
                        {item.villageName}
                      </div>
                      <div className="mt-0.5 text-xs text-ink-muted">{item.ashaName}</div>
                    </td>
                    <td className="px-5 py-4">
                      <RiskBadge level={item.riskLevel} />
                      <p className="mt-1 max-w-xs truncate text-xs text-ink-muted">
                        {item.riskReason}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      {getStatusBadge(item.referralStatus)}
                      <div className="mt-1 text-[11px] text-ink-muted">
                        {item.followUpStatusLabel}
                      </div>
                    </td>
                    <td className="px-5 py-4 text-xs text-ink-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <CalendarClock className="h-3.5 w-3.5" />
                        {item.nextFollowUpLabel}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-2">
                        {item.referralStatus === "NEW" ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => updateReferralStatus(item, "REVIEWED")}
                          >
                            <UserCheck className="h-3.5 w-3.5" />
                            Review
                          </Button>
                        ) : null}
                        {item.referralStatus === "NEW" || item.referralStatus === "REVIEWED" ? (
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => updateReferralStatus(item, "REFERRED")}
                          >
                            <Hospital className="h-3.5 w-3.5" />
                            Refer to PHC
                          </Button>
                        ) : null}
                        {item.referralStatus === "REFERRED" ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => updateReferralStatus(item, "TREATED")}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Mark Treated
                          </Button>
                        ) : null}
                        <Link
                          href={`/doctor/patients/${item.id}`}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-border-subtle px-2.5 text-xs font-medium text-ink hover:bg-canvas"
                        >
                          Profile
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
