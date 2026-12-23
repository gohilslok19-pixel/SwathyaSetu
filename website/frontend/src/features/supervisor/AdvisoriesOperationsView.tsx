"use client";

import * as React from "react";
import { Megaphone, RefreshCw, ShieldCheck } from "lucide-react";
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
import type {
  PortalAdvisoryRecord,
  PortalAuditEvent,
  PortalVillageSummary,
  PriorityLevel,
} from "@/types/portal";

export interface AdvisoriesOperationsViewProps {
  actorName: string;
}

/**
 * Operational Broadcast Advisory composer + delivery feed + Supervisor Audit Log.
 */
export function AdvisoriesOperationsView({ actorName }: AdvisoriesOperationsViewProps) {
  const { toast } = useToast();
  const [advisories, setAdvisories] = React.useState<PortalAdvisoryRecord[]>([]);
  const [villages, setVillages] = React.useState<PortalVillageSummary[]>([]);
  const [auditLogs, setAuditLogs] = React.useState<PortalAuditEvent[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [title, setTitle] = React.useState("");
  const [messageBody, setMessageBody] = React.useState("");
  const [targetVillageName, setTargetVillageName] = React.useState("All Block Villages");
  const [priority, setPriority] = React.useState<PriorityLevel>("HIGH");
  const [expiresAtUtc, setExpiresAtUtc] = React.useState("2026-12-25");
  const [publishing, setPublishing] = React.useState(false);

  const loadData = React.useCallback(async (forceFresh = false) => {
    if (!forceFresh) {
      setLoading(true);
    }
    setError(null);
    try {
      const portal = getPortalService();
      if (forceFresh) {
        portal.clearCache?.();
      }
      const [adv, vList, audits] = await Promise.all([
        portal.listAdvisories(),
        portal.listVillages(),
        portal.listAuditEvents("SUPERVISOR"),
      ]);
      setAdvisories(adv);
      setVillages(vList);
      setAuditLogs(audits);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load advisories.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadData(false);
    const service = getPortalService();
    if (service.mode !== "api") return;
    const intervalId = window.setInterval(() => {
      void loadData(true);
    }, 5_000);
    return () => window.clearInterval(intervalId);
  }, [loadData]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !messageBody.trim()) return;
    setPublishing(true);
    try {
      await getPortalService().publishAdvisory({
        title: title.trim(),
        messageBody: messageBody.trim(),
        targetVillageName,
        priority,
        expiresAtUtc: new Date(`${expiresAtUtc}T23:59:00Z`).toISOString(),
        actorName,
      });
      toast({
        title: "Advisory queued for ASHA sync",
        description: `Targeted to ${targetVillageName} and logged to operational audit trail.`,
        variant: "success",
      });
      setTitle("");
      setMessageBody("");
      await loadData();
    } catch (err) {
      toast({
        title: "Publish failed",
        description: err instanceof Error ? err.message : "Could not publish advisory.",
        variant: "critical",
      });
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-ink">
            Broadcast Advisories & Audit Trail
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Publish operational advisories to ASHA field apps and review supervisor administrative audit history.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => void loadData(true)}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      {error ? (
        <AlertBanner variant="critical" title="Error loading advisories" description={error} />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Megaphone className="h-4 w-4 text-teal" />
              Broadcast Advisory
            </CardTitle>
            <CardDescription>Appears in ASHA device advisory banner on sync</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePublish} className="space-y-3.5">
              <Input
                label="Advisory Title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Heatwave Screening Reminder"
              />
              <Select
                label="Target Village Scope"
                value={targetVillageName}
                onChange={(e) => setTargetVillageName(e.target.value)}
                options={[
                  { value: "All Block Villages", label: "All Block Villages" },
                  ...villages.map((v) => ({ value: v.name, label: v.name })),
                ]}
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
                  label="Expiry Date"
                  type="date"
                  required
                  value={expiresAtUtc}
                  onChange={(e) => setExpiresAtUtc(e.target.value)}
                />
              </div>
              <Textarea
                label="Operational Message"
                required
                value={messageBody}
                onChange={(e) => setMessageBody(e.target.value)}
                placeholder="Instructions for shaded rest, repeat measurements, or camp schedule..."
              />
              <Button type="submit" disabled={publishing} className="w-full">
                {publishing ? "Publishing..." : "Publish Advisory"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Published Advisories ({advisories.length})</CardTitle>
              <CardDescription>Tracks delivery state to field worker devices</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {loading ? (
                <div className="h-32 animate-pulse rounded-lg bg-surface-muted" />
              ) : advisories.length === 0 ? (
                <EmptyState
                  title="No advisories broadcast yet"
                  description="Use the left panel to broadcast operational notifications."
                />
              ) : (
                advisories.map((adv) => (
                  <div
                    key={adv.id}
                    className="rounded-xl border border-border-subtle bg-canvas/50 p-3.5 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-ink">{adv.title}</span>
                      <div className="flex items-center gap-1.5">
                        <Badge variant="warning">{adv.priority}</Badge>
                        <Badge variant="info">{adv.deliveryState}</Badge>
                      </div>
                    </div>
                    <p className="text-xs text-ink-secondary">{adv.messageBody}</p>
                    <p className="text-[11px] text-ink-muted">
                      Scope: {adv.targetVillageName} • By {adv.publishedBy}
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="h-4 w-4 text-navy" />
                Operational Audit Trail ({auditLogs.length})
              </CardTitle>
              <CardDescription>
                Append-only operational actions recorded without sensitive patient payloads
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-2 last:border-b-0 last:pb-0"
                >
                  <div>
                    <span className="font-semibold text-ink">{log.action}</span>{" "}
                    <span className="text-ink-secondary">— {log.summary}</span>
                  </div>
                  <span className="text-ink-muted">{log.actorName}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
