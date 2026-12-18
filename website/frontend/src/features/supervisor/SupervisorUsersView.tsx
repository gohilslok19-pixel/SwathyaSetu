"use client";

import * as React from "react";
import { UserPlus } from "lucide-react";
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Select,
  useToast,
} from "@/components/ui";
import { getPortalService } from "@/services";
import type { PortalAshaWorkerRecord, PortalVillageSummary } from "@/types/portal";

export interface SupervisorUsersViewProps {
  actorName: string;
}

/**
 * ASHA worker onboarding & village assignment management.
 * Account deactivation preserves all historical screening records cleanly.
 */
export function SupervisorUsersView({ actorName }: SupervisorUsersViewProps) {
  const { toast } = useToast();
  const [workers, setWorkers] = React.useState<PortalAshaWorkerRecord[]>([]);
  const [villages, setVillages] = React.useState<PortalVillageSummary[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [fullName, setFullName] = React.useState("");
  const [workerCode, setWorkerCode] = React.useState("");
  const [villageId, setVillageId] = React.useState("");
  const [creating, setCreating] = React.useState(false);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const portal = getPortalService();
      const [wList, vList] = await Promise.all([
        portal.listAshaWorkers(),
        portal.listVillages(),
      ]);
      setWorkers(wList);
      setVillages(vList);
      if (!villageId && vList[0]) {
        setVillageId(vList[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load user roster.");
    } finally {
      setLoading(false);
    }
  }, [villageId]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !workerCode.trim() || !villageId) return;
    setCreating(true);
    try {
      await getPortalService().createAshaWorker({
        fullName: fullName.trim(),
        workerCode: workerCode.trim().toUpperCase(),
        villageId,
        actorName,
      });
      toast({
        title: "ASHA worker added",
        description: "Worker profile created and assigned to selected village.",
        variant: "success",
      });
      setFullName("");
      setWorkerCode("");
      await loadData();
    } catch (err) {
      toast({
        title: "Unable to create ASHA user",
        description: err instanceof Error ? err.message : "Check fields and retry.",
        variant: "critical",
      });
    } finally {
      setCreating(false);
    }
  };

  const handleToggle = async (workerId: string) => {
    try {
      const updated = await getPortalService().toggleAshaWorkerStatus(workerId, actorName);
      toast({
        title: `Account ${updated.accountStatus}`,
        description: `${updated.fullName} updated cleanly; historical records preserved.`,
        variant: "info",
      });
      await loadData();
    } catch (err) {
      toast({
        title: "Update failed",
        description: err instanceof Error ? err.message : "Could not change status.",
        variant: "critical",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-ink">
          Healthcare Staff & Village Assignments
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Provision ASHA worker credentials, manage village mappings, and safely deactivate accounts without deleting screening history.
        </p>
      </div>

      {error ? (
        <AlertBanner variant="critical" title="Error loading roster" description={error} />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserPlus className="h-4 w-4 text-teal" />
              Add ASHA Worker
            </CardTitle>
            <CardDescription>Assign synthetic demo worker to a PHC village</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="space-y-3.5">
              <Input
                label="Full Name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Sunita Jadhav"
              />
              <Input
                label="Worker Code"
                required
                value={workerCode}
                onChange={(e) => setWorkerCode(e.target.value)}
                placeholder="e.g. ASHA-W05"
              />
              <Select
                label="Assigned Village"
                required
                value={villageId}
                onChange={(e) => setVillageId(e.target.value)}
                options={villages.map((v) => ({ value: v.id, label: v.name }))}
              />
              <Button type="submit" disabled={creating || !villageId} className="w-full">
                {creating ? "Provisioning..." : "Create ASHA Profile"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>ASHA Directory ({workers.length})</CardTitle>
            <CardDescription>Role & village assignments</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {loading ? (
              <div className="h-36 animate-pulse rounded-lg bg-surface-muted" />
            ) : (
              workers.map((w) => (
                <div
                  key={w.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-canvas/50 p-3.5"
                >
                  <div>
                    <p className="font-semibold text-sm text-ink">
                      {w.fullName}{" "}
                      <span className="font-normal text-xs text-ink-muted">({w.workerCode})</span>
                    </p>
                    <p className="text-xs text-ink-secondary">
                      Village: {w.villageName} • Visits this week: {w.visitsThisWeek}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={w.accountStatus === "ACTIVE" ? "teal" : "neutral"}>
                      {w.accountStatus}
                    </Badge>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void handleToggle(w.id)}
                    >
                      {w.accountStatus === "ACTIVE" ? "Deactivate" : "Activate"}
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
