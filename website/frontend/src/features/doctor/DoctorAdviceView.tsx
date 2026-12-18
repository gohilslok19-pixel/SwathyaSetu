"use client";

import * as React from "react";
import Link from "next/link";
import { MessageSquarePlus, RefreshCw } from "lucide-react";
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
  Select,
  Textarea,
  useToast,
} from "@/components/ui";
import { getPortalService } from "@/services";
import type { PortalDoctorAdvice, PortalPatientSummary } from "@/types/portal";

export interface DoctorAdviceViewProps {
  actorName: string;
}

/**
 * Doctor Advice & ASHA Operational Coordination Hub.
 */
export function DoctorAdviceView({ actorName }: DoctorAdviceViewProps) {
  const { toast } = useToast();
  const [adviceList, setAdviceList] = React.useState<PortalDoctorAdvice[]>([]);
  const [patients, setPatients] = React.useState<PortalPatientSummary[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [selectedPatientId, setSelectedPatientId] = React.useState("");
  const [adviceText, setAdviceText] = React.useState("");
  const [recommendRepeat, setRecommendRepeat] = React.useState(true);
  const [recommendPhc, setRecommendPhc] = React.useState(true);
  const [sendToAshaInbox, setSendToAshaInbox] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const portal = getPortalService();
      const [advice, queue] = await Promise.all([
        portal.listDoctorAdvice(),
        portal.listTriageQueue(),
      ]);
      setAdviceList(advice);
      setPatients(queue);
      if (queue[0] && !selectedPatientId) {
        setSelectedPatientId(queue[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load doctor advice.");
    } finally {
      setLoading(false);
    }
  }, [selectedPatientId]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatientId || !adviceText.trim()) return;
    setSubmitting(true);
    try {
      await getPortalService().sendDoctorAdvice({
        patientId: selectedPatientId,
        adviceText: adviceText.trim(),
        recommendRepeatScreening: recommendRepeat,
        recommendPhcAttendance: recommendPhc,
        sendToAshaInbox,
        actorName,
      });
      toast({
        title: "Advice queued for ASHA worker",
        description: "Instruction saved and queued for mobile sync.",
        variant: "success",
      });
      setAdviceText("");
      await loadData();
    } catch (err) {
      toast({
        title: "Unable to send advice",
        description: err instanceof Error ? err.message : "Error recording advice.",
        variant: "critical",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-ink">
            Doctor Advice to ASHA Workers
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Send follow-up and referral coordination instructions. Prescriptions are strictly disallowed.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => void loadData()}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      {error ? (
        <AlertBanner
          variant="critical"
          title="Error loading advice history"
          description={error}
        />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <MessageSquarePlus className="h-4 w-4 text-teal" />
              Compose Guidance
            </CardTitle>
            <CardDescription>
              Delivered to the assigned ASHA worker inbox on next sync.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <Select
                label="Patient"
                required
                value={selectedPatientId}
                onChange={(e) => setSelectedPatientId(e.target.value)}
                options={patients.map((p) => ({
                  value: p.id,
                  label: `${p.fullName} (${p.villageName})`,
                }))}
              />
              <Textarea
                label="Guidance Instruction"
                required
                value={adviceText}
                onChange={(e) => setAdviceText(e.target.value)}
                placeholder="Enter repeat screening request, shaded rest guidance, or PHC referral coordination..."
              />
              <div className="space-y-2 text-xs text-ink">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={recommendRepeat}
                    onChange={(e) => setRecommendRepeat(e.target.checked)}
                  />
                  Recommend repeat screening
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={recommendPhc}
                    onChange={(e) => setRecommendPhc(e.target.checked)}
                  />
                  Recommend PHC visit
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={sendToAshaInbox}
                    onChange={(e) => setSendToAshaInbox(e.target.checked)}
                  />
                  Send to ASHA inbox
                </label>
              </div>
              <Button type="submit" disabled={submitting || !selectedPatientId} className="w-full">
                {submitting ? "Sending..." : "Queue Doctor Advice"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Issued Doctor Advice Feed ({adviceList.length})</CardTitle>
            <CardDescription>Tracks delivery status to ASHA field devices</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="h-40 animate-pulse rounded-lg bg-surface-muted" />
            ) : adviceList.length === 0 ? (
              <EmptyState
                title="No advice sent yet"
                description="Use the form on the left to coordinate follow-ups with ASHA workers."
              />
            ) : (
              <div className="space-y-3">
                {adviceList.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-border-subtle bg-canvas/50 p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <Link
                          href={`/doctor/patients/${item.patientId}`}
                          className="font-semibold text-sm text-ink hover:text-teal hover:underline"
                        >
                          {item.patientName}
                        </Link>
                        <span className="ml-2 text-xs text-ink-secondary">
                          • {item.villageName} • ASHA: {item.targetAshaName}
                        </span>
                      </div>
                      <Badge
                        variant={
                          item.deliveryStatus === "READ_BY_ASHA"
                            ? "success"
                            : item.deliveryStatus === "DELIVERED"
                            ? "info"
                            : "warning"
                        }
                      >
                        {item.deliveryStatus}
                      </Badge>
                    </div>
                    <p className="text-sm text-ink">{item.adviceText}</p>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                      {item.recommendRepeatScreening ? (
                        <Badge variant="neutral">Repeat Screening</Badge>
                      ) : null}
                      {item.recommendPhcAttendance ? (
                        <Badge variant="neutral">PHC Attendance</Badge>
                      ) : null}
                      <span>By {item.authorName}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
