"use client";

import * as React from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import {
  AlertBanner,
  Badge,
  Button,
  DataTable,
  Dialog,
  Input,
  ScreeningRiskBadge,
  Select,
  Textarea,
  useToast,
  type DataTableColumn,
} from "@/components/ui";
import { getPortalService } from "@/services";
import type { ReferralStatus } from "@/types/domain";
import type { PortalReferralRecord } from "@/types/portal";

const TRANSITION_OPTIONS: Record<ReferralStatus, ReferralStatus[]> = {
  NEW: ["REVIEWED", "REFERRED", "TREATED"],
  REVIEWED: ["REFERRED", "TREATED"],
  REFERRED: ["TREATED"],
  TREATED: [],
};

export interface ReferralsWorkflowViewProps {
  actorName: string;
}

/**
 * Referral lifecycle management board for PHC doctors.
 */
export function ReferralsWorkflowView({ actorName }: ReferralsWorkflowViewProps) {
  const { toast } = useToast();
  const [referrals, setReferrals] = React.useState<PortalReferralRecord[]>([]);
  const [statusFilter, setStatusFilter] = React.useState<ReferralStatus | "ALL">("ALL");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Modal state
  const [activeReferral, setActiveReferral] = React.useState<PortalReferralRecord | null>(null);
  const [nextStatus, setNextStatus] = React.useState<ReferralStatus>("REVIEWED");
  const [destination, setDestination] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const loadReferrals = React.useCallback(async (forceFresh = false) => {
    if (!forceFresh) {
      setLoading(true);
    }
    setError(null);
    try {
      const service = getPortalService();
      if (forceFresh) {
        service.clearCache?.();
      }
      const items = await service.listReferrals();
      setReferrals(items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load referrals.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadReferrals(false);
    const service = getPortalService();
    if (service.mode !== "api") return;
    const intervalId = window.setInterval(() => {
      void loadReferrals(true);
    }, 5_000);
    return () => window.clearInterval(intervalId);
  }, [loadReferrals]);

  const openModal = (ref: PortalReferralRecord) => {
    const allowed = TRANSITION_OPTIONS[ref.status] ?? [];
    setActiveReferral(ref);
    setNextStatus(allowed[0] ?? ref.status);
    setDestination(ref.destinationFacility ?? "PHC Ramnagar");
    setNotes("");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeReferral) return;
    setSaving(true);
    try {
      await getPortalService().transitionReferralStatus({
        referralId: activeReferral.id,
        nextStatus,
        destinationFacility: destination.trim() || undefined,
        notes: notes.trim() || undefined,
        actorName,
      });
      toast({
        title: "Referral updated",
        description: `${activeReferral.patientName} moved to ${nextStatus}.`,
        variant: "success",
      });
      setActiveReferral(null);
      await loadReferrals();
    } catch (err) {
      toast({
        title: "Transition failed",
        description: err instanceof Error ? err.message : "Could not update referral.",
        variant: "critical",
      });
    } finally {
      setSaving(false);
    }
  };

  const filtered =
    statusFilter === "ALL" ? referrals : referrals.filter((r) => r.status === statusFilter);

  const columns: DataTableColumn<PortalReferralRecord>[] = [
    {
      key: "patient",
      header: "Patient & Village",
      render: (r) => (
        <div>
          <Link
            href={`/doctor/patients/${r.patientId}`}
            className="font-semibold text-ink hover:text-teal hover:underline"
          >
            {r.patientName}
          </Link>
          <p className="text-xs text-ink-secondary">{r.villageName}</p>
        </div>
      ),
    },
    {
      key: "severity",
      header: "Risk & Reasons",
      render: (r) => (
        <div className="space-y-1 max-w-sm">
          <ScreeningRiskBadge level={r.severity} />
          <p className="text-xs text-ink-secondary">{r.reasons[0]}</p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status & Facility",
      render: (r) => (
        <div className="space-y-1">
          <Badge
            variant={
              r.status === "NEW"
                ? "critical"
                : r.status === "TREATED"
                ? "success"
                : "info"
            }
          >
            {r.status}
          </Badge>
          {r.destinationFacility ? (
            <p className="text-xs text-ink-muted">{r.destinationFacility}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: "notes",
      header: "Notes",
      render: (r) => <span className="text-xs text-ink-secondary">{r.notes ?? "—"}</span>,
    },
    {
      key: "actions",
      header: "Action",
      align: "right",
      render: (r) =>
        TRANSITION_OPTIONS[r.status].length > 0 ? (
          <Button variant="outline" size="sm" onClick={() => openModal(r)}>
            Update Status
          </Button>
        ) : (
          <span className="text-xs text-ink-muted">Completed</span>
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-ink">Referrals Management</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Track and transition high-risk screening referrals from NEW through TREATED or CLOSED.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-48">
            <Select
              label="Filter Status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as ReferralStatus | "ALL")}
              options={[
                { value: "ALL", label: "All Statuses" },
                { value: "NEW", label: "NEW" },
                { value: "REVIEWED", label: "REVIEWED" },
                { value: "REFERRED", label: "REFERRED" },
                { value: "TREATED", label: "TREATED" },
              ]}
            />
          </div>
          <Button variant="secondary" size="sm" className="mt-5" onClick={() => void loadReferrals()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>
      </div>

      {error ? (
        <AlertBanner
          variant="critical"
          title="Failed to load referrals"
          description={error}
        />
      ) : (
        <DataTable
          data={filtered}
          columns={columns}
          getRowKey={(r) => r.id}
          isLoading={loading}
          emptyTitle="No referrals in this status"
          emptyDescription="Choose another status filter or review new high-risk alerts from Triage Queue."
        />
      )}

      <Dialog
        open={Boolean(activeReferral)}
        onClose={() => setActiveReferral(null)}
        title={
          activeReferral
            ? `Transition Referral — ${activeReferral.patientName}`
            : "Update Referral"
        }
        description="Status updates are validated against approved referral transitions and audited."
      >
        {activeReferral ? (
          <form onSubmit={handleSave} className="space-y-4">
            <Select
              label="Next Status"
              value={nextStatus}
              onChange={(e) => setNextStatus(e.target.value as ReferralStatus)}
              options={TRANSITION_OPTIONS[activeReferral.status].map((s) => ({
                value: s,
                label: s,
              }))}
            />
            <Input
              label="Destination PHC / Facility"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
            />
            <Textarea
              label="Review / Coordination Notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Document clinician coordination steps..."
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setActiveReferral(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Confirm Transition"}
              </Button>
            </div>
          </form>
        ) : null}
      </Dialog>
    </div>
  );
}
