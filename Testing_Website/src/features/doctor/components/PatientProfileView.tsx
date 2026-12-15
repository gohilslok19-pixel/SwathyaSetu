"use client";

import * as React from "react";
import Link from "next/link";
import { Badge, Button, RiskBadge, useToast } from "@/components/ui";
import type { ClinicalCaseRecord, ClinicalNoteEntry } from "@/types/domain";

export interface PatientProfileViewProps {
  record: ClinicalCaseRecord;
  doctorName: string;
}

function TrendSvg({
  values,
  stroke,
  label,
}: {
  values: number[];
  stroke: string;
  label: string;
}) {
  const safe = values.length >= 2 ? values : [0, 0];
  const min = Math.min(...safe);
  const max = Math.max(...safe);
  const span = Math.max(max - min, 1);

  const coords = safe.map((val, idx) => {
    const x = 20 + (idx / (safe.length - 1)) * 280;
    const y = 70 - ((val - min) / span) * 48;
    return { x, y };
  });

  const pointsAttr = coords.map((p) => `${p.x.toFixed(0)},${p.y.toFixed(0)}`).join(" ");

  return (
    <svg viewBox="0 0 320 88" className="h-24 w-full" aria-label={label}>
      <polyline fill="none" stroke="#E4EBE7" strokeWidth="1" points="12,72 308,72" />
      <polyline fill="none" stroke="#E4EBE7" strokeWidth="1" points="12,38 308,38" />
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pointsAttr}
      />
      {coords.map((pt, i) => (
        <circle
          key={i}
          cx={pt.x}
          cy={pt.y}
          r={i === coords.length - 1 ? 5 : 3.5}
          fill={i === coords.length - 1 ? stroke : "#16865B"}
        />
      ))}
    </svg>
  );
}

export function PatientProfileView({ record, doctorName }: PatientProfileViewProps) {
  const { toast } = useToast();
  const [referralStatus, setReferralStatus] = React.useState(record.referralStatus);
  const [noteInput, setNoteInput] = React.useState("");
  const [notes, setNotes] = React.useState<ClinicalNoteEntry[]>(record.notes);

  const handleSaveNote = () => {
    if (!noteInput.trim()) return;
    const newEntry: ClinicalNoteEntry = {
      id: `note-${Date.now()}`,
      authorName: doctorName,
      dateLabel: "15 Dec 2026",
      note: noteInput.trim(),
    };
    setNotes((prev) => [newEntry, ...prev]);
    setNoteInput("");
    toast({
      title: "Review note saved",
      description: "Recorded in patient review timeline.",
      variant: "success",
    });
  };

  return (
    <div className="space-y-6">
      {/* Header Profile Card */}
      <section className="flex flex-col gap-4 rounded-2xl border border-border-subtle bg-surface p-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-2xl font-bold text-ink">{record.patientName}</h1>
            <RiskBadge level={record.riskLevel} />
            <Badge variant="info">{referralStatus}</Badge>
          </div>
          <p className="text-sm text-ink-secondary">
            {record.ageLabel} · {record.genderLabel} · Household {record.householdCode} ·{" "}
            {record.villageName} · ASHA: {record.ashaName}
          </p>
          <div className="flex flex-wrap gap-2">
            <Badge variant="neutral">{record.category}</Badge>
            <Badge variant="neutral">Sync: Confirmed</Badge>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="primary"
            onClick={() => {
              setReferralStatus("REVIEWED");
              toast({ title: "Case marked as Reviewed", variant: "success" });
            }}
          >
            {referralStatus === "REVIEWED" ? "Marked Reviewed ✓" : "Mark Reviewed"}
          </Button>
          <Link
            href="/doctor/advice"
            className="inline-flex h-10 items-center rounded-xl border border-border-subtle bg-surface px-4 text-sm font-semibold text-ink hover:bg-surface-muted"
          >
            Create Doctor Advice
          </Link>
        </div>
      </section>

      {/* 4 Overview Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <article className="rounded-2xl border border-border-subtle bg-surface p-4 space-y-1">
          <span className="text-xs font-medium text-ink-muted">Latest Screening</span>
          <p className="font-display text-lg font-semibold text-ink tabular-nums">
            {record.syncedAtLabel}
          </p>
          <span className="text-xs text-ink-secondary">Synced via ASHA {record.ashaName}</span>
        </article>
        <article className="rounded-2xl border border-border-subtle bg-surface p-4 space-y-1">
          <span className="text-xs font-medium text-ink-muted">Current Risk</span>
          <p className="font-display text-lg font-semibold text-[#D93636]">{record.riskReason}</p>
          <span className="text-xs text-ink-secondary">Rule-based screening alert</span>
        </article>
        <article className="rounded-2xl border border-border-subtle bg-surface p-4 space-y-1">
          <span className="text-xs font-medium text-ink-muted">Last Visit</span>
          <p className="font-display text-lg font-semibold text-ink tabular-nums">
            {record.lastVisitLabel}
          </p>
          <span className="text-xs text-ink-secondary">{record.followUpStatusLabel}</span>
        </article>
        <article className="rounded-2xl border border-border-subtle bg-surface p-4 space-y-1">
          <span className="text-xs font-medium text-ink-muted">Next Follow-up</span>
          <p className="font-display text-lg font-semibold text-teal tabular-nums">
            {record.nextFollowUpLabel}
          </p>
          <span className="text-xs text-ink-secondary">PHC evaluation recommended</span>
        </article>
      </section>

      {/* Vital Trends */}
      <section className="rounded-2xl border border-border-subtle bg-surface p-6 space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-ink">Vital Trends</h2>
            <p className="text-xs text-ink-muted">
              Last 5 synchronized screenings · Synthetic demo measurements
            </p>
          </div>
          <Badge variant="neutral">Oct – Dec 2026</Badge>
        </header>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <article className="rounded-xl border border-border-subtle p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink">Blood Pressure (Systolic mmHg)</span>
              <span className="font-mono text-xs font-semibold text-[#D93636] tabular-nums">
                {record.bp}
              </span>
            </div>
            <TrendSvg values={record.bpTrend} stroke="#D93636" label="Blood pressure trend" />
          </article>

          <article className="rounded-xl border border-border-subtle p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink">SpO2 (%)</span>
              <span className="font-mono text-xs font-semibold text-risk-warning-text tabular-nums">
                {record.spo2}
              </span>
            </div>
            <TrendSvg values={record.spo2Trend} stroke="#F2A900" label="SpO2 trend" />
          </article>

          <article className="rounded-xl border border-border-subtle p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink">Temperature (°F)</span>
              <span className="font-mono text-xs font-semibold text-teal tabular-nums">
                {record.tempF}
              </span>
            </div>
            <TrendSvg values={record.tempTrend} stroke="#16865B" label="Temperature trend" />
          </article>

          <article className="rounded-xl border border-border-subtle p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-ink">Random Blood Sugar (mg/dL)</span>
              <span className="font-mono text-xs font-semibold text-ink tabular-nums">
                {record.rbs ?? "110 mg/dL"}
              </span>
            </div>
            <TrendSvg values={record.rbsTrend} stroke="#3B82F6" label="Blood sugar trend" />
          </article>
        </div>
      </section>

      {/* History Timeline + Notes */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        <section className="xl:col-span-7 rounded-2xl border border-border-subtle bg-surface p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-ink">Screening History</h2>
          {record.visits.length === 0 ? (
            <p className="text-sm text-ink-muted">Baseline record synced cleanly from field device.</p>
          ) : (
            <ol className="space-y-3">
              {record.visits.map((v) => (
                <li key={v.id} className="rounded-xl border border-border-subtle p-4 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-ink">
                      {v.recordedAtLabel} — {v.visitTitle}
                    </span>
                    <RiskBadge level={v.riskLevel} />
                  </div>
                  <p className="font-mono text-xs text-ink tabular-nums">{v.vitalsLine}</p>
                  <p className="text-xs text-ink-secondary">{v.summary}</p>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="xl:col-span-5 rounded-2xl border border-border-subtle bg-surface p-6 space-y-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-ink">Clinical Review Notes</h2>
            <p className="text-xs text-ink-muted">
              Screening &amp; coordination log (not a prescription record)
            </p>
          </div>
          <textarea
            rows={4}
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            placeholder="Add screening observation or follow-up coordination plan..."
            className="w-full rounded-xl border border-border-subtle bg-canvas p-3 text-sm text-ink focus:bg-surface focus:border-teal focus:outline-none"
          />
          <div className="flex justify-end">
            <Button onClick={handleSaveNote} disabled={!noteInput.trim()}>
              Save Review Note
            </Button>
          </div>
          <div className="space-y-3 border-t border-border-subtle pt-4">
            {notes.map((n) => (
              <div key={n.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-ink">{n.authorName}</span>
                  <span className="font-mono text-ink-muted">{n.dateLabel}</span>
                </div>
                <p className="text-xs text-ink-secondary">{n.note}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
