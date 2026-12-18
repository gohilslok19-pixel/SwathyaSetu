"use client";

import * as React from "react";
import Link from "next/link";
import { Baby, HeartPulse, RefreshCw } from "lucide-react";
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
  ScreeningRiskBadge,
} from "@/components/ui";
import { getPortalService } from "@/services";
import type { PortalPatientSummary } from "@/types/portal";

/**
 * Maternal & Child Watchlist tracking pregnancies, postpartum risks, and children under 5.
 */
export function MaternalChildWatchlistView() {
  const [patients, setPatients] = React.useState<PortalPatientSummary[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const items = await getPortalService().getMaternalChildWatchlist();
      setPatients(items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load watchlist.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const maternal = patients.filter(
    (p) => p.pregnancyStatus !== "NONE" || p.categories.includes("PREGNANT")
  );
  const under5 = patients.filter((p) => p.categories.includes("CHILD_UNDER_5"));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-ink">
            Maternal & Child Health Watchlist
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Priority tracking for antenatal/postpartum screenings and IMNCI under-five pathways.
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
          title="Unable to load watchlist"
          description={error}
        />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <HeartPulse className="h-4 w-4 text-teal" />
              Maternal & Postpartum Overlay ({maternal.length})
            </CardTitle>
            <CardDescription>
              Pregnant and postpartum patients requiring danger-sign vigilance
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {loading ? (
              <div className="h-32 animate-pulse rounded-lg bg-surface-muted" />
            ) : maternal.length === 0 ? (
              <EmptyState
                title="No maternal cases flagged"
                description="No pregnant or postpartum screenings currently in the synthetic queue."
              />
            ) : (
              maternal.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-border-subtle bg-canvas/50 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/doctor/patients/${p.id}`}
                      className="font-semibold text-ink hover:text-teal hover:underline"
                    >
                      {p.fullName}
                    </Link>
                    <Badge variant="teal">
                      {p.pregnancyStatus}
                      {p.gestationWeeks ? ` (${p.gestationWeeks}w)` : ""}
                    </Badge>
                  </div>
                  <ScreeningRiskBadge
                    level={p.latestScreeningRiskLevel}
                    reason={p.latestReasons[0]}
                  />
                  <p className="text-xs text-ink-secondary">
                    {p.villageName} • Vitals: {p.latestVitalsSummary} • ASHA: {p.assignedAshaName}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Baby className="h-4 w-4 text-navy" />
              Newborn, Infant & Under-5 Watchlist ({under5.length})
            </CardTitle>
            <CardDescription>
              Age-in-days & IMNCI respiratory/feeding/SpO2 screening cases
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {loading ? (
              <div className="h-32 animate-pulse rounded-lg bg-surface-muted" />
            ) : under5.length === 0 ? (
              <EmptyState
                title="No under-five alerts"
                description="No newborn or child under-5 screenings currently require review."
              />
            ) : (
              under5.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-border-subtle bg-canvas/50 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/doctor/patients/${p.id}`}
                      className="font-semibold text-ink hover:text-teal hover:underline"
                    >
                      {p.fullName}
                    </Link>
                    <Badge variant="navy">{p.ageSummary}</Badge>
                  </div>
                  <ScreeningRiskBadge
                    level={p.latestScreeningRiskLevel}
                    reason={p.latestReasons[0]}
                  />
                  <p className="text-xs text-ink-secondary">
                    {p.villageName} • Vitals: {p.latestVitalsSummary} • ASHA: {p.assignedAshaName}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
