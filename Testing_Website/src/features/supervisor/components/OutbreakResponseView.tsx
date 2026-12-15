"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, MapPin, ShieldAlert } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, useToast } from "@/components/ui";
import type { OutbreakAlertSignal, ResponseTaskItem } from "@/types/domain";

export interface OutbreakResponseViewProps {
  initialAlerts: OutbreakAlertSignal[];
  initialTasks: ResponseTaskItem[];
}

const COLUMNS: Array<{ id: ResponseTaskItem["column"]; title: string }> = [
  { id: "NEW", title: "New Escalation" },
  { id: "ASSIGNED", title: "Assigned to PHC" },
  { id: "IN_PROGRESS", title: "Field Action Active" },
  { id: "COMPLETED", title: "Resolved / Closed" },
];

export function OutbreakResponseView({
  initialAlerts,
  initialTasks,
}: OutbreakResponseViewProps) {
  const { toast } = useToast();
  const [alerts, setAlerts] = React.useState(initialAlerts);
  const [tasks, setTasks] = React.useState(initialTasks);

  const handleAcknowledgeAlert = (alertItem: OutbreakAlertSignal) => {
    setAlerts((prev) =>
      prev.map((a) => (a.id === alertItem.id ? { ...a, status: "Acknowledged by Block" } : a))
    );
    toast({
      title: `${alertItem.alertCode} acknowledged`,
      description: `Coordinating response for ${alertItem.villageName} with ${alertItem.assignedDoctor}.`,
      variant: "success",
    });
  };

  const advanceTask = (task: ResponseTaskItem) => {
    const order: ResponseTaskItem["column"][] = ["NEW", "ASSIGNED", "IN_PROGRESS", "COMPLETED"];
    const nextIdx = order.indexOf(task.column) + 1;
    const nextCol = order[nextIdx];
    if (!nextCol) return;
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, column: nextCol } : t))
    );
    toast({
      title: `Task moved to ${nextCol}`,
      description: `${task.title} (${task.villageName})`,
      variant: "info",
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-ink">
            Block Outbreak Response Center
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Coordinate field supply dispatches, doctor medical camps, and ASHA door-to-door drives
            triggered by cluster alerts.
          </p>
        </div>

        <Link
          href="/supervisor/advisories"
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-teal px-4 text-sm font-semibold text-white hover:bg-teal-hover"
        >
          Broadcast Block Advisory
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Active Surveillance Signals */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {alerts.map((al) => (
          <div
            key={al.id}
            className="flex flex-col justify-between rounded-2xl border border-border-subtle bg-surface p-5 shadow-sm"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-ink-muted">{al.alertCode}</span>
                <Badge
                  variant={
                    al.priority === "Critical"
                      ? "critical"
                      : al.priority === "High"
                        ? "warning"
                        : "info"
                  }
                >
                  {al.priority}
                </Badge>
              </div>
              <div className="mt-2 flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-teal" />
                <h2 className="font-display text-base font-bold text-ink">
                  {al.villageName} — {al.alertType}
                </h2>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-ink-muted">{al.signalSummary}</p>
            </div>

            <div className="mt-4 space-y-2.5 border-t border-border-subtle pt-3 text-xs">
              <div className="flex justify-between text-ink-muted">
                <span>Cluster Count: {al.reportsCount}</span>
                <span className="font-medium text-ink">MO: {al.assignedDoctor}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 font-semibold text-navy">
                  <ShieldAlert className="h-3.5 w-3.5 text-teal" />
                  {al.status}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleAcknowledgeAlert(al)}
                >
                  Acknowledge
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Response Task Board */}
      <Card>
        <CardHeader>
          <CardTitle>Block Response Execution Board</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {COLUMNS.map((col) => {
              const colTasks = tasks.filter((t) => t.column === col.id);
              return (
                <div
                  key={col.id}
                  className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-canvas p-3.5"
                >
                  <div className="flex items-center justify-between px-1">
                    <span className="text-xs font-bold uppercase tracking-wide text-ink">
                      {col.title}
                    </span>
                    <span className="rounded-full bg-surface px-2 py-0.5 font-mono text-[11px] font-bold text-ink-muted">
                      {colTasks.length}
                    </span>
                  </div>

                  {colTasks.length === 0 ? (
                    <p className="py-6 text-center text-xs text-ink-muted">No tasks in stage</p>
                  ) : (
                    colTasks.map((task) => (
                      <div
                        key={task.id}
                        className="rounded-xl border border-border-subtle bg-surface p-3.5 shadow-sm"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <Badge
                            variant={
                              task.priorityTone === "critical"
                                ? "critical"
                                : task.priorityTone === "warning"
                                  ? "warning"
                                  : "success"
                            }
                          >
                            {task.badgeLabel}
                          </Badge>
                          <span className="text-[11px] font-medium text-ink-muted">
                            {task.dueLabel}
                          </span>
                        </div>
                        <h3 className="mt-2 text-sm font-semibold text-ink">{task.title}</h3>
                        <p className="mt-1 text-xs text-ink-muted">
                          {task.villageName} • {task.meta}
                        </p>

                        {col.id !== "COMPLETED" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="mt-3 w-full"
                            onClick={() => advanceTask(task)}
                          >
                            Move to Next Stage
                          </Button>
                        ) : (
                          <div className="mt-3 flex items-center gap-1 text-xs font-semibold text-teal">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Verified Complete
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
