"use client";

import * as React from "react";
import { Calendar, CheckCircle2, Hospital, MapPin, Plus } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, useToast } from "@/components/ui";
import type { DoctorAssignmentRecord, VillageOperationalRecord } from "@/types/domain";

export interface DoctorAssignmentViewProps {
  initialAssignments: DoctorAssignmentRecord[];
  villages: VillageOperationalRecord[];
}

export function DoctorAssignmentView({
  initialAssignments,
  villages,
}: DoctorAssignmentViewProps) {
  const { toast } = useToast();
  const [assignments, setAssignments] = React.useState(initialAssignments);
  const [doctorName, setDoctorName] = React.useState("Dr. Rajesh Sharma");
  const [villageName, setVillageName] = React.useState(villages[0]?.name ?? "Rampur");
  const [assignmentType, setAssignmentType] = React.useState<
    "Village Health Camp" | "Scheduled Village Visit" | "Critical Response"
  >("Village Health Camp");
  const [date, setDate] = React.useState("2026-04-20");
  const [priority, setPriority] = React.useState<"Critical" | "High" | "Normal">("High");
  const [notes, setNotes] = React.useState("");

  const handleAssign = (event: React.FormEvent) => {
    event.preventDefault();
    const created: DoctorAssignmentRecord = {
      id: `asg-${Date.now()}`,
      doctorName,
      phcName: "PHC Rampur",
      villageName,
      assignmentType,
      date,
      priority,
      status: "Confirmed",
      notes: notes.trim() || `${assignmentType} coordinated via Supervisor block desk.`,
    };
    setAssignments((prev) => [created, ...prev]);
    setNotes("");
    toast({
      title: `Assigned ${doctorName} to ${villageName}`,
      description: `${assignmentType} scheduled for ${date}.`,
      variant: "success",
    });
  };

  const handleMarkCompleted = (id: string) => {
    setAssignments((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status: "Completed" } : a))
    );
    toast({
      title: "Outreach marked completed",
      description: "Doctor camp/visit completion logged for block reporting.",
      variant: "success",
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-ink">
          Doctor Outreach &amp; Village Camp Assignment
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Coordinate PHC Medical Officer deployments, village screening camps, and urgent outbreak
          investigations.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Schedule Doctor Deployment</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAssign} className="space-y-4">
              <div>
                <label
                  htmlFor="assign-doctor"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-muted"
                >
                  Medical Officer
                </label>
                <select
                  id="assign-doctor"
                  value={doctorName}
                  onChange={(e) => setDoctorName(e.target.value)}
                  className="h-10 w-full rounded-xl border border-border-subtle bg-canvas px-3 text-sm text-ink outline-none focus:border-teal"
                >
                  <option>Dr. Rajesh Sharma</option>
                  <option>Dr. Sunita Verma</option>
                  <option>Dr. Anil Kulkarni</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="assign-village"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-muted"
                  >
                    Target Village
                  </label>
                  <select
                    id="assign-village"
                    value={villageName}
                    onChange={(e) => setVillageName(e.target.value)}
                    className="h-10 w-full rounded-xl border border-border-subtle bg-canvas px-3 text-xs text-ink outline-none focus:border-teal"
                  >
                    {villages.map((v) => (
                      <option key={v.id} value={v.name}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="assign-priority"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-muted"
                  >
                    Priority
                  </label>
                  <select
                    id="assign-priority"
                    value={priority}
                    onChange={(e) =>
                      setPriority(e.target.value as "Critical" | "High" | "Normal")
                    }
                    className="h-10 w-full rounded-xl border border-border-subtle bg-canvas px-3 text-xs text-ink outline-none focus:border-teal"
                  >
                    <option value="Critical">Critical</option>
                    <option value="High">High</option>
                    <option value="Normal">Normal</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="assign-type"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-muted"
                  >
                    Outreach Type
                  </label>
                  <select
                    id="assign-type"
                    value={assignmentType}
                    onChange={(e) =>
                      setAssignmentType(
                        e.target.value as
                          | "Village Health Camp"
                          | "Scheduled Village Visit"
                          | "Critical Response"
                      )
                    }
                    className="h-10 w-full rounded-xl border border-border-subtle bg-canvas px-3 text-xs text-ink outline-none focus:border-teal"
                  >
                    <option>Village Health Camp</option>
                    <option>Scheduled Village Visit</option>
                    <option>Critical Response</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="assign-date"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-muted"
                  >
                    Visit Date
                  </label>
                  <input
                    id="assign-date"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="h-10 w-full rounded-xl border border-border-subtle bg-canvas px-3 text-xs text-ink outline-none focus:border-teal"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="assign-notes"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-muted"
                >
                  Logistics &amp; Kit Notes
                </label>
                <textarea
                  id="assign-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="ORS kits, mobile BP cuffs, high-risk ANC follow-up roster..."
                  className="w-full rounded-xl border border-border-subtle bg-canvas p-3 text-sm text-ink outline-none focus:border-teal"
                />
              </div>

              <Button type="submit" variant="primary" className="w-full">
                <Plus className="h-4 w-4" />
                Confirm Doctor Assignment
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Scheduled Outreach Roster ({assignments.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {assignments.map((asg) => (
                <div
                  key={asg.id}
                  className="rounded-xl border border-border-subtle bg-canvas p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <Hospital className="h-4 w-4 text-teal" />
                        <h3 className="font-semibold text-ink">{asg.doctorName}</h3>
                        <Badge
                          variant={
                            asg.priority === "Critical"
                              ? "critical"
                              : asg.priority === "High"
                                ? "warning"
                                : "info"
                          }
                        >
                          {asg.priority}
                        </Badge>
                      </div>
                      <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                        <span className="inline-flex items-center gap-1 font-medium text-ink">
                          <MapPin className="h-3.5 w-3.5 text-teal" />
                          {asg.villageName}
                        </span>
                        <span>•</span>
                        <span>{asg.assignmentType}</span>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" />
                          {asg.date}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          asg.status === "Completed"
                            ? "success"
                            : asg.status === "Confirmed"
                              ? "info"
                              : "warning"
                        }
                      >
                        {asg.status}
                      </Badge>
                      {asg.status !== "Completed" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleMarkCompleted(asg.id)}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Complete
                        </Button>
                      ) : null}
                    </div>
                  </div>
                  <p className="mt-2.5 text-xs text-ink-muted">{asg.notes}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
