"use client";

import * as React from "react";
import { RefreshCw, WifiOff } from "lucide-react";
import {
  AlertBanner,
  Badge,
  Button,
  DataTable,
  useToast,
  type DataTableColumn,
} from "@/components/ui";
import { getPortalService } from "@/services";
import type { PortalAshaWorkerRecord } from "@/types/portal";

export interface AshaWorkersViewProps {
  actorName: string;
}

/**
 * ASHA worker activity, household coverage, and offline sync health monitoring table.
 */
export function AshaWorkersView({ actorName }: AshaWorkersViewProps) {
  const { toast } = useToast();
  const [workers, setWorkers] = React.useState<PortalAshaWorkerRecord[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [togglingId, setTogglingId] = React.useState<string | null>(null);

  const loadWorkers = React.useCallback(async (forceFresh = false) => {
    if (!forceFresh) {
      setLoading(true);
    }
    setError(null);
    try {
      const service = getPortalService();
      if (forceFresh) {
        service.clearCache?.();
      }
      const items = await service.listAshaWorkers();
      setWorkers(items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load ASHA worker directory.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadWorkers(false);
    const service = getPortalService();
    if (service.mode !== "api") return;
    const intervalId = window.setInterval(() => {
      void loadWorkers(true);
    }, 5_000);
    return () => window.clearInterval(intervalId);
  }, [loadWorkers]);

  const handleToggleStatus = async (worker: PortalAshaWorkerRecord) => {
    setTogglingId(worker.id);
    try {
      const updated = await getPortalService().toggleAshaWorkerStatus(worker.id, actorName);
      toast({
        title: `Worker ${updated.accountStatus === "ACTIVE" ? "activated" : "deactivated"}`,
        description: `${updated.fullName} status updated. Historical visit records remain intact.`,
        variant: updated.accountStatus === "ACTIVE" ? "success" : "warning",
      });
      await loadWorkers();
    } catch (err) {
      toast({
        title: "Status toggle failed",
        description: err instanceof Error ? err.message : "Could not update status.",
        variant: "critical",
      });
    } finally {
      setTogglingId(null);
    }
  };

  const unsyncedCount = workers.filter((w) => w.syncWarning3PlusDays).length;

  const columns: DataTableColumn<PortalAshaWorkerRecord>[] = [
    {
      key: "name",
      header: "ASHA Worker",
      sortable: true,
      sortValue: (w) => w.fullName,
      render: (w) => (
        <div>
          <p className="font-semibold text-ink">{w.fullName}</p>
          <p className="text-xs text-ink-muted">
            {w.workerCode} • {w.villageName}
          </p>
        </div>
      ),
    },
    {
      key: "activity",
      header: "Weekly Screenings",
      sortable: true,
      sortValue: (w) => w.visitsThisWeek,
      render: (w) => (
        <div className="text-xs">
          <p className="font-semibold text-ink">{w.visitsThisWeek} visits</p>
          <p className="text-ink-secondary">{w.highRiskFlagsCount} high-risk flags</p>
        </div>
      ),
    },
    {
      key: "coverage",
      header: "HH Coverage",
      sortable: true,
      sortValue: (w) => w.householdCoveragePct,
      render: (w) => <span className="font-semibold text-sm">{w.householdCoveragePct}%</span>,
    },
    {
      key: "sync",
      header: "Sync Status",
      sortable: true,
      sortValue: (w) => w.daysSinceLastSync,
      render: (w) => (
        <div className="space-y-1">
          {w.syncWarning3PlusDays ? (
            <Badge variant="critical" icon={<WifiOff className="h-3 w-3" />}>
              Unsynced {w.daysSinceLastSync}d ({w.pendingSyncCount} pending)
            </Badge>
          ) : (
            <Badge variant="success">
              Synced {w.daysSinceLastSync}d ago ({w.pendingSyncCount} pending)
            </Badge>
          )}
        </div>
      ),
    },
    {
      key: "status",
      header: "Account",
      render: (w) => (
        <Badge variant={w.accountStatus === "ACTIVE" ? "teal" : "neutral"}>
          {w.accountStatus}
        </Badge>
      ),
    },
    {
      key: "action",
      header: "Action",
      align: "right",
      render: (w) => (
        <Button
          variant="outline"
          size="sm"
          disabled={togglingId === w.id}
          onClick={() => void handleToggleStatus(w)}
        >
          {w.accountStatus === "ACTIVE" ? "Deactivate" : "Reactivate"}
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-ink">
            ASHA Worker Activity & Sync Monitoring
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Track weekly screening counts, pending offline queues, and 3+ day unsynced warnings.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => void loadWorkers(true)}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      {unsyncedCount > 0 ? (
        <AlertBanner
          variant="warning"
          title={`${unsyncedCount} ASHA worker(s) unsynced for 3+ days`}
          description="Coordinate connectivity support or manual verification so pending offline screening records sync cleanly."
        />
      ) : null}

      {error ? (
        <AlertBanner variant="critical" title="Error loading ASHA workers" description={error} />
      ) : (
        <DataTable
          data={workers}
          columns={columns}
          getRowKey={(w) => w.id}
          isLoading={loading}
          emptyTitle="No ASHA workers registered"
          emptyDescription="Use User & Village Management to assign ASHA staff."
        />
      )}
    </div>
  );
}
