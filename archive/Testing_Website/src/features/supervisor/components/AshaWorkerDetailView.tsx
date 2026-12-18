"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, CloudOff, MessageSquarePlus, Smartphone } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, useToast } from "@/components/ui";
import type { AshaWorkerOperationalRecord } from "@/types/domain";

export interface AshaWorkerDetailViewProps {
  worker: AshaWorkerOperationalRecord;
  supervisorName: string;
}

export function AshaWorkerDetailView({ worker, supervisorName }: AshaWorkerDetailViewProps) {
  const { toast } = useToast();
  const [notes, setNotes] = React.useState(worker.supportNotes);
  const [draftNote, setDraftNote] = React.useState("");

  const handleAddSupportNote = (event: React.FormEvent) => {
    event.preventDefault();
    if (!draftNote.trim()) return;

    setNotes((prev) => [
      {
        id: `sn-${Date.now()}`,
        dateLabel: "Just now",
        author: supervisorName,
        note: draftNote.trim(),
      },
      ...prev,
    ]);
    setDraftNote("");
    toast({
      title: "Support log saved",
      description: `Added coordination note for ${worker.fullName}.`,
      variant: "success",
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/supervisor/asha-workers"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to ASHA Worker Monitoring
        </Link>

        <div className="mt-3 flex flex-col justify-between gap-4 rounded-2xl border border-border-subtle bg-surface p-6 shadow-sm sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-2xl font-extrabold text-ink">{worker.fullName}</h1>
              <Badge
                variant={
                  worker.syncState === "Synced"
                    ? "success"
                    : worker.syncState === "Pending"
                      ? "warning"
                      : "critical"
                }
              >
                Sync: {worker.syncState}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-ink-muted">
              <span className="font-mono">{worker.workerCode}</span> • {worker.villageName} •{" "}
              {worker.phcName}
            </p>
          </div>

          <Button
            variant="primary"
            onClick={() =>
              toast({
                title: `Scheduled field sync support for ${worker.fullName}`,
                description: "ANM sub-centre check-in queued.",
                variant: "success",
              })
            }
          >
            Schedule Sync Assistance
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-sm">
          <p className="text-xs font-semibold text-ink-muted">Week Screenings</p>
          <p className="mt-1.5 font-display text-2xl font-extrabold text-ink">
            {worker.screeningsThisWeek}
          </p>
          <p className="text-xs text-ink-muted">{worker.coveragePct}% of village weekly goal</p>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-sm">
          <p className="text-xs font-semibold text-ink-muted">High-Risk Escalated</p>
          <p className="mt-1.5 font-display text-2xl font-extrabold text-ink">
            {worker.highRiskFlagged}
          </p>
          <p className="text-xs text-ink-muted">Routed to PHC Medical Officer</p>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-sm">
          <p className="text-xs font-semibold text-ink-muted">Buffered Offline Records</p>
          <p className="mt-1.5 font-display text-2xl font-extrabold text-risk-warning-text">
            {worker.pendingRecords}
          </p>
          <p className="text-xs text-ink-muted">Last sync: {worker.lastSyncLabel}</p>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-sm">
          <p className="text-xs font-semibold text-ink-muted">Mobile App Build</p>
          <p className="mt-1.5 flex items-center gap-1.5 font-mono text-lg font-bold text-ink">
            <Smartphone className="h-4 w-4 text-teal" />
            {worker.appVersion}
          </p>
          <p className="text-xs text-ink-muted">{worker.accountStatus}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Recent Sync Batch History</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {worker.recentBatches.map((batch) => (
                <div
                  key={batch.id}
                  className="flex items-center justify-between rounded-xl border border-border-subtle bg-canvas p-3.5"
                >
                  <div>
                    <p className="text-sm font-semibold text-ink">{batch.label}</p>
                    <p className="text-xs text-ink-muted">{batch.meta}</p>
                  </div>
                  <Badge variant={batch.status === "Acknowledged" ? "success" : "warning"}>
                    {batch.status === "Acknowledged" ? (
                      <span className="inline-flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3" />
                        {batch.status}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1">
                        <CloudOff className="h-3 w-3" />
                        {batch.status}
                      </span>
                    )}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Supervisor Support &amp; Coordination Notes</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAddSupportNote} className="mb-4 flex gap-2">
              <input
                type="text"
                value={draftNote}
                onChange={(e) => setDraftNote(e.target.value)}
                placeholder="Add connectivity support or supply note..."
                className="h-10 flex-1 rounded-xl border border-border-subtle bg-canvas px-3 text-sm text-ink outline-none focus:border-teal"
              />
              <Button type="submit" variant="primary">
                <MessageSquarePlus className="h-4 w-4" />
                Add Note
              </Button>
            </form>

            <div className="space-y-3">
              {notes.map((n) => (
                <div key={n.id} className="rounded-xl border border-border-subtle bg-canvas p-3.5">
                  <p className="text-xs font-semibold text-navy">
                    {n.author} • {n.dateLabel}
                  </p>
                  <p className="mt-1 text-sm text-ink">{n.note}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
