"use client";

import * as React from "react";
import { AlertTriangle, ClipboardList, RefreshCw } from "lucide-react";
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  Dialog,
  Input,
  Select,
  Textarea,
  useToast,
  type DataTableColumn,
} from "@/components/ui";
import { getPortalService } from "@/services";
import type {
  PortalResponseTask,
  PortalVillageSummary,
  PriorityLevel,
  ResponseTaskStatus,
  ResponseTaskType,
} from "@/types/portal";

const NEXT_TASK_STATUSES: Record<ResponseTaskStatus, ResponseTaskStatus[]> = {
  NEW: ["ASSIGNED", "IN_PROGRESS", "COMPLETED", "CANCELLED"],
  ASSIGNED: ["IN_PROGRESS", "COMPLETED", "CANCELLED"],
  IN_PROGRESS: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

export interface OutbreakResponseViewProps {
  actorName: string;
}

/**
 * Outbreak response task coordination + configurable escalation threshold workflow.
 */
export function OutbreakResponseView({ actorName }: OutbreakResponseViewProps) {
  const { toast } = useToast();
  const [tasks, setTasks] = React.useState<PortalResponseTask[]>([]);
  const [villages, setVillages] = React.useState<PortalVillageSummary[]>([]);
  const [thresholdHours, setThresholdHours] = React.useState(24);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Create form
  const [villageId, setVillageId] = React.useState("");
  const [taskType, setTaskType] = React.useState<ResponseTaskType>("MEDICAL_CAMP");
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [ownerName, setOwnerName] = React.useState("ANM Sunita Deshmukh");
  const [priority, setPriority] = React.useState<PriorityLevel>("HIGH");
  const [deadlineDate, setDeadlineDate] = React.useState("2026-12-21");
  const [savingTask, setSavingTask] = React.useState(false);

  // Transition modal
  const [editingTask, setEditingTask] = React.useState<PortalResponseTask | null>(null);
  const [nextStatus, setNextStatus] = React.useState<ResponseTaskStatus>("IN_PROGRESS");
  const [completionNotes, setCompletionNotes] = React.useState("");
  const [savingThreshold, setSavingThreshold] = React.useState(false);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const portal = getPortalService();
      const [taskList, vList, ov] = await Promise.all([
        portal.listResponseTasks(),
        portal.listVillages(),
        portal.getSupervisorOverview(),
      ]);
      setTasks(taskList);
      setVillages(vList);
      setThresholdHours(ov.escalationThresholdHours);
      if (!villageId && vList[0]) {
        setVillageId(vList[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load response tasks.");
    } finally {
      setLoading(false);
    }
  }, [villageId]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSaveThreshold = async () => {
    setSavingThreshold(true);
    try {
      const updated = await getPortalService().updateEscalationThresholdHours(
        thresholdHours,
        actorName
      );
      toast({
        title: "Escalation threshold updated",
        description: `Unacknowledged critical alerts escalate after ${updated} hours.`,
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Invalid threshold",
        description: err instanceof Error ? err.message : "Range 1–168 hours.",
        variant: "critical",
      });
    } finally {
      setSavingThreshold(false);
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!villageId || !title.trim() || !description.trim()) return;
    setSavingTask(true);
    try {
      await getPortalService().createResponseTask({
        villageId,
        taskType,
        title: title.trim(),
        description: description.trim(),
        ownerName: ownerName.trim(),
        priority,
        deadlineDate,
        actorName,
      });
      toast({
        title: "Response task created",
        description: `Assigned ${taskType.replaceAll("_", " ")} task to ${ownerName}.`,
        variant: "success",
      });
      setTitle("");
      setDescription("");
      await loadData();
    } catch (err) {
      toast({
        title: "Task creation failed",
        description: err instanceof Error ? err.message : "Could not create task.",
        variant: "critical",
      });
    } finally {
      setSavingTask(false);
    }
  };

  const handleTransition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTask) return;
    try {
      await getPortalService().transitionResponseTask({
        taskId: editingTask.id,
        nextStatus,
        completionNotes: completionNotes.trim() || undefined,
        actorName,
      });
      toast({
        title: "Task status updated",
        description: `Task moved to ${nextStatus}.`,
        variant: "success",
      });
      setEditingTask(null);
      setCompletionNotes("");
      await loadData();
    } catch (err) {
      toast({
        title: "Transition failed",
        description: err instanceof Error ? err.message : "Could not transition task.",
        variant: "critical",
      });
    }
  };

  const columns: DataTableColumn<PortalResponseTask>[] = [
    {
      key: "task",
      header: "Response Task",
      render: (t) => (
        <div className="space-y-0.5 max-w-sm">
          <p className="font-semibold text-ink">{t.title}</p>
          <p className="text-xs text-ink-secondary">{t.description}</p>
          <Badge variant="neutral">{t.taskType.replaceAll("_", " ")}</Badge>
        </div>
      ),
    },
    {
      key: "village",
      header: "Village & Owner",
      render: (t) => (
        <div className="text-xs">
          <p className="font-semibold text-ink">{t.villageName}</p>
          <p className="text-ink-muted">{t.ownerName}</p>
        </div>
      ),
    },
    {
      key: "priority",
      header: "Priority & Deadline",
      render: (t) => (
        <div className="space-y-1 text-xs">
          <Badge variant={t.priority === "URGENT" || t.priority === "HIGH" ? "critical" : "warning"}>
            {t.priority}
          </Badge>
          <p className="text-ink-muted">Due {t.deadlineDate}</p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (t) => (
        <Badge
          variant={
            t.status === "COMPLETED"
              ? "success"
              : t.status === "CANCELLED"
              ? "neutral"
              : "warning"
          }
        >
          {t.status}
        </Badge>
      ),
    },
    {
      key: "action",
      header: "Action",
      align: "right",
      render: (t) =>
        NEXT_TASK_STATUSES[t.status].length > 0 ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const firstNext = NEXT_TASK_STATUSES[t.status][0] ?? "IN_PROGRESS";
              setEditingTask(t);
              setNextStatus(firstNext);
              setCompletionNotes("");
            }}
          >
            Update
          </Button>
        ) : (
          <span className="text-xs text-ink-muted">Closed</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-ink">
            Outbreak Response Tasks & Escalations
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Coordinate field interventions, doctor camps, water testing, and unresolved alert escalation rules.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => void loadData()}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      {/* Escalation Threshold Rule */}
      <Card>
        <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <h2 className="font-semibold text-ink flex items-center gap-2 text-sm">
              <AlertTriangle className="h-4 w-4 text-risk-warning-text" />
              Configurable Alert Escalation Window
            </h2>
            <p className="text-xs text-ink-secondary">
              Unacknowledged critical village signals exceeding this window appear in the Block Escalation Watchlist.
            </p>
          </div>
          <div className="flex items-end gap-2">
            <Input
              label="Escalation Window (hours)"
              type="number"
              min={1}
              max={168}
              value={thresholdHours}
              onChange={(e) => setThresholdHours(Number(e.target.value) || 24)}
            />
            <Button
              variant="outline"
              size="sm"
              disabled={savingThreshold}
              onClick={() => void handleSaveThreshold()}
            >
              {savingThreshold ? "Saving..." : "Apply Threshold"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {error ? (
        <AlertBanner variant="critical" title="Error loading tasks" description={error} />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardList className="h-4 w-4 text-teal" />
              Create Response Task
            </CardTitle>
            <CardDescription>Creates tracked field coordination action</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateTask} className="space-y-3">
              <Select
                label="Village"
                required
                value={villageId}
                onChange={(e) => setVillageId(e.target.value)}
                options={villages.map((v) => ({ value: v.id, label: v.name }))}
              />
              <Select
                label="Task Category"
                value={taskType}
                onChange={(e) => setTaskType(e.target.value as ResponseTaskType)}
                options={[
                  { value: "DOCTOR_ASSIGNMENT", label: "Doctor Assignment" },
                  { value: "MEDICAL_CAMP", label: "Medical Camp" },
                  { value: "ADDITIONAL_SCREENING", label: "Additional Screening" },
                  { value: "PHC_ESCALATION", label: "PHC Escalation" },
                  { value: "WATER_TESTING_REQUEST", label: "Water Testing Request" },
                  { value: "HEALTH_RESOURCE_COORDINATION", label: "Health Resource Coordination" },
                  { value: "CUSTOM_TASK", label: "Custom Operational Task" },
                ]}
              />
              <Input
                label="Task Title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Deploy weekend screening camp"
              />
              <Textarea
                label="Action Scope & Instructions"
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              <Input
                label="Responsible Owner"
                required
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
              />
              <div className="grid grid-cols-2 gap-2">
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
                <Input
                  label="Deadline"
                  type="date"
                  required
                  value={deadlineDate}
                  onChange={(e) => setDeadlineDate(e.target.value)}
                />
              </div>
              <Button type="submit" disabled={savingTask || !villageId} className="w-full">
                {savingTask ? "Creating..." : "Create Task"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="lg:col-span-2">
          <DataTable
            data={tasks}
            columns={columns}
            getRowKey={(t) => t.id}
            isLoading={loading}
            emptyTitle="No response tasks"
            emptyDescription="Create a task or confirm a doctor outbreak insight to populate operational tasks."
          />
        </div>
      </div>

      <Dialog
        open={Boolean(editingTask)}
        onClose={() => setEditingTask(null)}
        title={editingTask ? `Update Task — ${editingTask.title}` : "Update Task"}
        description="Status transitions are logged in the supervisor audit trail."
      >
        {editingTask ? (
          <form onSubmit={handleTransition} className="space-y-4">
            <Select
              label="Next Task Status"
              value={nextStatus}
              onChange={(e) => setNextStatus(e.target.value as ResponseTaskStatus)}
              options={NEXT_TASK_STATUSES[editingTask.status].map((s) => ({
                value: s,
                label: s.replaceAll("_", " "),
              }))}
            />
            <Textarea
              label="Completion / Progress Notes"
              value={completionNotes}
              onChange={(e) => setCompletionNotes(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditingTask(null)}>
                Cancel
              </Button>
              <Button type="submit">Save Update</Button>
            </div>
          </form>
        ) : null}
      </Dialog>
    </div>
  );
}
