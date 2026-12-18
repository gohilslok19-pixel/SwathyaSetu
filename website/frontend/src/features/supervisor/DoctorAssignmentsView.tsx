"use client";

import * as React from "react";
import { RefreshCw, Stethoscope } from "lucide-react";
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
  Select,
  Textarea,
  useToast,
} from "@/components/ui";
import { getPortalService } from "@/services";
import type { PortalDoctorAssignment, PortalVillageSummary, PriorityLevel } from "@/types/portal";

export interface DoctorAssignmentsViewProps {
  actorName: string;
}

/**
 * Doctor Village & Medical Camp Assignment workflow.
 * Defaults to Village/Camp visits; individual patient visits require explicit exceptional justification.
 */
export function DoctorAssignmentsView({ actorName }: DoctorAssignmentsViewProps) {
  const { toast } = useToast();
  const [assignments, setAssignments] = React.useState<PortalDoctorAssignment[]>([]);
  const [villages, setVillages] = React.useState<PortalVillageSummary[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [assignmentKind, setAssignmentKind] = React.useState<
    "VILLAGE_CAMP" | "INDIVIDUAL_EXCEPTION"
  >("VILLAGE_CAMP");
  const [villageId, setVillageId] = React.useState("");
  const [doctorName, setDoctorName] = React.useState("Dr. Rajesh Kulkarni");
  const [scheduledDate, setScheduledDate] = React.useState("2026-12-20");
  const [priority, setPriority] = React.useState<PriorityLevel>("HIGH");
  const [reason, setReason] = React.useState("");
  const [patientLabel, setPatientLabel] = React.useState("");
  const [cannotTravelJustification, setCannotTravelJustification] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const portal = getPortalService();
      const [assigns, vList] = await Promise.all([
        portal.listDoctorAssignments(),
        portal.listVillages(),
      ]);
      setAssignments(assigns);
      setVillages(vList);
      if (!villageId && vList[0]) {
        setVillageId(vList[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load doctor assignments.");
    } finally {
      setLoading(false);
    }
  }, [villageId]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!villageId || !reason.trim()) return;
    setSaving(true);
    try {
      await getPortalService().createDoctorAssignment({
        assignmentKind,
        villageId,
        doctorName: doctorName.trim(),
        scheduledDate,
        reason: reason.trim(),
        priority,
        patientLabel:
          assignmentKind === "INDIVIDUAL_EXCEPTION" ? patientLabel.trim() : undefined,
        cannotTravelJustification:
          assignmentKind === "INDIVIDUAL_EXCEPTION"
            ? cannotTravelJustification.trim()
            : undefined,
        actorName,
      });
      toast({
        title: "Doctor assignment scheduled",
        description:
          assignmentKind === "VILLAGE_CAMP"
            ? "Village / medical camp roster updated."
            : "Exceptional individual visit approved with logged privacy justification.",
        variant: "success",
      });
      setReason("");
      setPatientLabel("");
      setCannotTravelJustification("");
      await loadData();
    } catch (err) {
      toast({
        title: "Unable to create assignment",
        description: err instanceof Error ? err.message : "Validation error.",
        variant: "critical",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-ink">
            Doctor Village & Camp Assignments
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Coordinate PHC Medical Officer visits at village or camp scale to maximize coverage and preserve patient privacy.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => void loadData()}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      {error ? (
        <AlertBanner variant="critical" title="Error loading assignments" description={error} />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Stethoscope className="h-4 w-4 text-teal" />
              Assign Doctor Visit
            </CardTitle>
            <CardDescription>Default: Village or Medical Camp assignment</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <Select
                label="Assignment Scope"
                value={assignmentKind}
                onChange={(e) =>
                  setAssignmentKind(e.target.value as "VILLAGE_CAMP" | "INDIVIDUAL_EXCEPTION")
                }
                options={[
                  { value: "VILLAGE_CAMP", label: "Village / Medical Camp (Standard)" },
                  {
                    value: "INDIVIDUAL_EXCEPTION",
                    label: "Exceptional Individual Visit (Cannot Travel)",
                  },
                ]}
              />

              {assignmentKind === "INDIVIDUAL_EXCEPTION" ? (
                <AlertBanner
                  variant="warning"
                  title="Exceptional Privacy Workflow"
                  description="Individual patient home visits require a minimal identifier label and documented inability-to-travel justification."
                />
              ) : null}

              <Select
                label="Village"
                required
                value={villageId}
                onChange={(e) => setVillageId(e.target.value)}
                options={villages.map((v) => ({ value: v.id, label: v.name }))}
              />
              <Input
                label="Medical Officer"
                required
                value={doctorName}
                onChange={(e) => setDoctorName(e.target.value)}
              />
              <Input
                label="Scheduled Date"
                type="date"
                required
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
              />
              <Select
                label="Priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                options={[
                  { value: "LOW", label: "Low" },
                  { value: "MEDIUM", label: "Medium" },
                  { value: "HIGH", label: "High" },
                  { value: "URGENT", label: "Urgent" },
                ]}
              />
              <Textarea
                label="Operational Purpose / Camp Goal"
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Follow-up screening camp for cluster or maternal cases..."
              />

              {assignmentKind === "INDIVIDUAL_EXCEPTION" ? (
                <>
                  <Input
                    label="Minimal Patient / Household Reference"
                    required
                    value={patientLabel}
                    onChange={(e) => setPatientLabel(e.target.value)}
                    placeholder="e.g. HH-014 Elderly Follow-up"
                  />
                  <Textarea
                    label="Cannot-Travel Justification"
                    required
                    value={cannotTravelJustification}
                    onChange={(e) => setCannotTravelJustification(e.target.value)}
                    placeholder="Document why PHC travel is unsafe or infeasible..."
                  />
                </>
              ) : null}

              <Button type="submit" disabled={saving || !villageId} className="w-full">
                {saving ? "Scheduling..." : "Schedule Doctor Assignment"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Scheduled Doctor Roster ({assignments.length})</CardTitle>
            <CardDescription>Tracks village camp schedules & audit history</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="h-40 animate-pulse rounded-lg bg-surface-muted" />
            ) : assignments.length === 0 ? (
              <EmptyState
                title="No assignments scheduled"
                description="Use the left panel to assign a doctor to a village or medical camp."
              />
            ) : (
              <div className="space-y-3">
                {assignments.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-border-subtle bg-canvas/50 p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold text-sm text-ink">
                          {item.villageName} — {item.doctorName}
                        </span>
                        <span className="ml-2 text-xs text-ink-muted">
                          Date: {item.scheduledDate}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Badge
                          variant={
                            item.assignmentKind === "INDIVIDUAL_EXCEPTION" ? "warning" : "teal"
                          }
                        >
                          {item.assignmentKind === "INDIVIDUAL_EXCEPTION"
                            ? "Individual Exception"
                            : "Village / Camp"}
                        </Badge>
                        <Badge variant="info">{item.status}</Badge>
                      </div>
                    </div>
                    <p className="text-sm text-ink-secondary">{item.reason}</p>
                    {item.cannotTravelJustification ? (
                      <p className="text-xs text-risk-warning-text">
                        Exception Ref: {item.patientLabel} — {item.cannotTravelJustification}
                      </p>
                    ) : null}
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
