"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, ClipboardList, MessageSquarePlus, ShieldAlert } from "lucide-react";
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
  Input,
  ScreeningRiskBadge,
  Select,
  SyncStatusBadge,
  Textarea,
  useToast,
} from "@/components/ui";
import { getPortalService } from "@/services";
import type { ReferralStatus } from "@/types/domain";
import type { PortalPatientDetail } from "@/types/portal";
import { VitalsTrendChart } from "./VitalsTrendChart";

export interface PatientClinicalProfileViewProps {
  patientId: string;
  actorName: string;
}

const VALID_TRANSITIONS: Record<ReferralStatus, ReferralStatus[]> = {
  NEW: ["REVIEWED", "REFERRED", "TREATED"],
  REVIEWED: ["REFERRED", "TREATED"],
  REFERRED: ["TREATED"],
  TREATED: [],
};

/**
 * Full clinical review view for an authorized patient:
 * age/household metadata, vital trend chart, visit evidence (original + repeat + ActivityContext),
 * referral transitions, and doctor advice messaging to ASHA workers.
 */
export function PatientClinicalProfileView({
  patientId,
  actorName,
}: PatientClinicalProfileViewProps) {
  const { toast } = useToast();
  const [detail, setDetail] = React.useState<PortalPatientDetail | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Referral form state
  const [selectedNextStatus, setSelectedNextStatus] = React.useState<ReferralStatus>("REVIEWED");
  const [destinationFacility, setDestinationFacility] = React.useState("PHC Ramnagar / CHC Wardha");
  const [referralNotes, setReferralNotes] = React.useState("");
  const [submittingReferral, setSubmittingReferral] = React.useState(false);

  // Advice form state
  const [adviceText, setAdviceText] = React.useState("");
  const [recommendRepeat, setRecommendRepeat] = React.useState(true);
  const [recommendPhc, setRecommendPhc] = React.useState(true);
  const [sendToAshaInbox, setSendToAshaInbox] = React.useState(true);
  const [submittingAdvice, setSubmittingAdvice] = React.useState(false);

  const loadDetail = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await getPortalService().getPatientDetail(patientId);
      setDetail(result);
      if (result && result.referrals[0]) {
        const current = result.referrals[0].status;
        const allowed = VALID_TRANSITIONS[current] ?? [];
        if (allowed[0]) {
          setSelectedNextStatus(allowed[0]);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load patient clinical record.");
    } finally {
      setLoading(false);
    }
  }, [patientId]);

  React.useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const handleTransitionReferral = async (e: React.FormEvent) => {
    e.preventDefault();
    const referral = detail?.referrals[0];
    if (!referral) return;

    setSubmittingReferral(true);
    try {
      await getPortalService().transitionReferralStatus({
        referralId: referral.id,
        nextStatus: selectedNextStatus,
        destinationFacility: destinationFacility.trim() || undefined,
        notes: referralNotes.trim() || undefined,
        actorName,
      });
      toast({
        title: "Referral status updated",
        description: `Moved referral to ${selectedNextStatus} and logged audit event.`,
        variant: "success",
      });
      setReferralNotes("");
      await loadDetail();
    } catch (err) {
      toast({
        title: "Referral update failed",
        description: err instanceof Error ? err.message : "Could not transition referral.",
        variant: "critical",
      });
    } finally {
      setSubmittingReferral(false);
    }
  };

  const handleSendAdvice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adviceText.trim()) return;

    setSubmittingAdvice(true);
    try {
      await getPortalService().sendDoctorAdvice({
        patientId,
        adviceText: adviceText.trim(),
        recommendRepeatScreening: recommendRepeat,
        recommendPhcAttendance: recommendPhc,
        sendToAshaInbox,
        actorName,
      });
      toast({
        title: "Doctor advice queued for ASHA sync",
        description: "Operational follow-up instruction recorded without prescribing medications.",
        variant: "success",
      });
      setAdviceText("");
      await loadDetail();
    } catch (err) {
      toast({
        title: "Failed to save advice",
        description: err instanceof Error ? err.message : "Could not record doctor advice.",
        variant: "critical",
      });
    } finally {
      setSubmittingAdvice(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-32 animate-pulse rounded-xl border border-border-subtle bg-surface" />
        <div className="h-56 animate-pulse rounded-xl border border-border-subtle bg-surface" />
      </div>
    );
  }

  if (error) {
    return (
      <AlertBanner
        variant="critical"
        title="Error loading clinical record"
        description={error}
      />
    );
  }

  if (!detail) {
    return (
      <EmptyState
        title="Patient record not found"
        description="This synthetic patient ID is unavailable or outside your assigned PHC scope."
        action={
          <Link
            href="/doctor/triage"
            className="rounded-lg bg-navy px-4 py-2 text-sm font-semibold text-white"
          >
            Back to Triage Queue
          </Link>
        }
      />
    );
  }

  const { patient, visits, referrals, adviceHistory } = detail;
  const activeReferral = referrals[0] ?? null;
  const allowedNext = activeReferral ? VALID_TRANSITIONS[activeReferral.status] : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/doctor/triage"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Triage Queue
        </Link>
        <Badge variant="navy">Synthetic Clinical Case</Badge>
      </div>

      {/* Patient Summary Header */}
      <Card>
        <CardContent className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-ink">{patient.fullName}</h1>
              <Badge variant="neutral">{patient.ageSummary}</Badge>
              <Badge variant="neutral">{patient.gender}</Badge>
              {patient.pregnancyStatus !== "NONE" ? (
                <Badge variant="teal">
                  {patient.pregnancyStatus}
                  {patient.gestationWeeks ? ` (${patient.gestationWeeks}w)` : ""}
                </Badge>
              ) : null}
            </div>
            <p className="text-sm text-ink-secondary">
              Household: <strong>{patient.householdLabel}</strong> • Village:{" "}
              <strong>{patient.villageName}</strong> ({patient.phcName}) • ASHA:{" "}
              <strong>{patient.assignedAshaName}</strong>
            </p>
            <ScreeningRiskBadge
              level={patient.latestScreeningRiskLevel}
              reason={patient.latestReasons.join(" ")}
            />
          </div>
          <div className="rounded-lg border border-border-subtle bg-canvas px-4 py-3 text-xs space-y-1">
            <p className="font-semibold text-ink">Current Referral Status</p>
            <p className="text-sm font-bold text-teal">{patient.referralStatus}</p>
            {patient.followUpDueAtUtc ? (
              <p className="text-ink-muted">
                Follow-up due:{" "}
                {new Date(patient.followUpDueAtUtc).toLocaleDateString("en-IN", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })}
              </p>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <VitalsTrendChart visits={visits} />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Screening Visits & Evidence Timeline */}
        <div className="space-y-4 lg:col-span-2">
          <h2 className="text-base font-semibold text-ink flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-teal" />
            Screening Visits & Deterministic Rule Evidence ({visits.length})
          </h2>
          {visits.map((visit) => (
            <Card key={visit.id}>
              <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="text-sm">
                    Visit recorded{" "}
                    {new Date(visit.recordedAtUtc).toLocaleString("en-IN", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </CardTitle>
                  <CardDescription>
                    Origin: {visit.originMode} • ASHA: {visit.ashaWorkerName} • Rule Version:{" "}
                    <code>{visit.ruleVersion}</code> ({visit.ruleIds.join(", ")})
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <SyncStatusBadge status={visit.syncStatus} />
                  <ScreeningRiskBadge level={visit.screeningRiskLevel} />
                </div>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                {/* Original + Repeat Vitals Grid */}
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    Measured Vitals (Original & Repeat Readings Preserved)
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
                    {visit.vitals.map((v, idx) => (
                      <div
                        key={`${v.type}-${idx}`}
                        className="rounded-lg border border-border-subtle bg-canvas/60 px-3 py-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-ink-secondary">
                            {v.type.replaceAll("_", " ")}
                          </span>
                          <Badge variant={v.isRepeat ? "teal" : "neutral"}>
                            {v.isRepeat ? "Repeat" : "Initial"}
                          </Badge>
                        </div>
                        <p className="mt-1 text-base font-bold text-ink">
                          {v.value} <span className="text-xs font-normal">{v.unit}</span>
                        </p>
                        {v.contextNote ? (
                          <p className="mt-0.5 text-[11px] text-ink-muted">{v.contextNote}</p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Activity & Heat Context */}
                <div className="rounded-lg border border-border-subtle bg-surface-muted/50 p-3 text-xs space-y-1">
                  <p className="font-semibold text-ink">
                    Activity & Heat Context: {visit.activityContext.recentActivity} • Heat:{" "}
                    {visit.activityContext.recentHeatExposure} • Resting before check:{" "}
                    {visit.activityContext.restingBeforeMeasurement ? "Yes" : "No"} • Quality:{" "}
                    {visit.activityContext.measurementQuality}
                  </p>
                  <p className="text-ink-secondary">{visit.activityContext.interpretationText}</p>
                </div>

                {/* Symptoms & Next Action */}
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-ink">
                    Reported Symptoms:{" "}
                    <span className="font-normal text-ink-secondary">
                      {visit.symptoms.length > 0 ? visit.symptoms.join(", ") : "None reported"}
                    </span>
                  </p>
                  <p className="text-xs font-semibold text-ink">
                    Rule Reasons:{" "}
                    <span className="font-normal text-ink-secondary">
                      {visit.riskReasons.join(" ")}
                    </span>
                  </p>
                  <AlertBanner
                    variant={visit.screeningRiskLevel === "RED" ? "critical" : "info"}
                    title="Recommended Next Action"
                    description={visit.requiredNextAction}
                  />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Right Column: Referral Management & Doctor Advice */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldAlert className="h-4 w-4 text-teal" />
                Referral Transition
              </CardTitle>
              <CardDescription>
                Enforces approved workflow states and logs every change to audit history.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!activeReferral ? (
                <EmptyState
                  title="No active referral"
                  description="This patient is currently in routine screening without an open referral."
                />
              ) : allowedNext.length === 0 ? (
                <div className="flex items-center gap-2 text-sm text-risk-normal-text">
                  <CheckCircle2 className="h-4 w-4" />
                  Referral is closed ({activeReferral.status}).
                </div>
              ) : (
                <form onSubmit={handleTransitionReferral} className="space-y-3">
                  <Select
                    label="Transition To Status"
                    value={selectedNextStatus}
                    onChange={(e) => setSelectedNextStatus(e.target.value as ReferralStatus)}
                    options={allowedNext.map((s) => ({ value: s, label: s.replaceAll("_", " ") }))}
                  />
                  <Input
                    label="Destination PHC / Facility"
                    value={destinationFacility}
                    onChange={(e) => setDestinationFacility(e.target.value)}
                    placeholder="e.g. PHC Ramnagar / Sub-District Hospital"
                  />
                  <Textarea
                    label="Clinical Coordination Notes (no diagnosis claims)"
                    value={referralNotes}
                    onChange={(e) => setReferralNotes(e.target.value)}
                    placeholder="Record review guidance, transport need, or follow-up check instructions..."
                  />
                  <Button type="submit" disabled={submittingReferral} className="w-full">
                    {submittingReferral ? "Updating..." : "Update Referral Status"}
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <MessageSquarePlus className="h-4 w-4 text-teal" />
                Send Guidance to ASHA Worker
              </CardTitle>
              <CardDescription>
                Operational & follow-up instructions synced to ASHA inbox. Never enter prescriptions.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={handleSendAdvice} className="space-y-3">
                <Textarea
                  label="Doctor Guidance Message"
                  required
                  value={adviceText}
                  onChange={(e) => setAdviceText(e.target.value)}
                  placeholder="e.g. Request repeat resting BP measurement after 24 hours and coordinate PHC visit..."
                />
                <div className="space-y-2 text-xs text-ink">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={recommendRepeat}
                      onChange={(e) => setRecommendRepeat(e.target.checked)}
                    />
                    Recommend repeat screening measurement
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={recommendPhc}
                      onChange={(e) => setRecommendPhc(e.target.checked)}
                    />
                    Recommend PHC / Medical Officer attendance
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={sendToAshaInbox}
                      onChange={(e) => setSendToAshaInbox(e.target.checked)}
                    />
                    Deliver directly to ASHA sync inbox
                  </label>
                </div>
                <Button type="submit" variant="secondary" disabled={submittingAdvice} className="w-full">
                  {submittingAdvice ? "Queuing..." : "Send Doctor Advice"}
                </Button>
              </form>

              {adviceHistory.length > 0 ? (
                <div className="space-y-2 border-t border-border-subtle pt-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    Advice History ({adviceHistory.length})
                  </p>
                  {adviceHistory.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-lg border border-border-subtle bg-canvas/50 p-2.5 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-ink">{item.authorName}</span>
                        <Badge variant="info">{item.deliveryStatus}</Badge>
                      </div>
                      <p className="text-ink-secondary">{item.adviceText}</p>
                    </div>
                  ))}
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
