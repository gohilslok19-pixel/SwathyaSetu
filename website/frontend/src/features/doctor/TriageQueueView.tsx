"use client";

import * as React from "react";
import Link from "next/link";
import { RefreshCw, Search } from "lucide-react";
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  DataTable,
  Input,
  ScreeningRiskBadge,
  Select,
  type DataTableColumn,
} from "@/components/ui";
import { getPortalService } from "@/services";
import type { ReferralStatus, ScreeningRiskLevel } from "@/types/domain";
import type { PortalPatientSummary, ScreeningCategoryCode } from "@/types/portal";

export interface TriageQueueViewProps {
  title?: string;
  description?: string;
  initialVillageId?: string;
  initialSearch?: string;
}

const REFERRAL_LABELS: Record<ReferralStatus, string> = {
  NEW: "New Alert",
  REVIEWED: "Reviewed",
  REFERRED: "Referred",
  TREATED: "Treated",
};

/**
 * Severity-first clinical triage queue & patient screening directory with multi-criteria filters.
 */
export function TriageQueueView({
  title = "Clinical Triage Queue",
  description = "Ordered by rule-evaluated severity (RED → ORANGE → AMBER → GREEN), then recency. Supports date, category, village, and referral status filtering.",
  initialVillageId = "",
  initialSearch = "",
}: TriageQueueViewProps) {
  const [patients, setPatients] = React.useState<PortalPatientSummary[]>([]);
  const [villages, setVillages] = React.useState<Array<{ value: string; label: string }>>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [search, setSearch] = React.useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = React.useState(initialSearch);
  const [riskLevel, setRiskLevel] = React.useState<ScreeningRiskLevel | "ALL">("ALL");
  const [category, setCategory] = React.useState<ScreeningCategoryCode | "ALL">("ALL");
  const [villageId, setVillageId] = React.useState(initialVillageId);
  const [referralStatus, setReferralStatus] = React.useState<ReferralStatus | "ALL">("ALL");
  const [dateFrom, setDateFrom] = React.useState("");
  const [dateTo, setDateTo] = React.useState("");

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 220);
    return () => clearTimeout(timer);
  }, [search]);

  React.useEffect(() => {
    let active = true;
    getPortalService()
      .listVillages()
      .then((villageList) => {
        if (!active) return;
        setVillages([
          { value: "", label: "All Villages" },
          ...villageList.map((v) => ({ value: v.id, label: v.name })),
        ]);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const loadData = React.useCallback(async (forceFresh = false) => {
    if (!forceFresh) {
      setLoading(true);
    }
    setError(null);
    try {
      const service = getPortalService();
      if (forceFresh) {
        service.clearCache?.();
      }
      const rows = await service.listTriageQueue({
        search: debouncedSearch.trim() || undefined,
        riskLevel,
        category,
        villageId: villageId || undefined,
        referralStatus,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
      });
      setPatients(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load triage queue.");
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, riskLevel, category, villageId, referralStatus, dateFrom, dateTo]);

  React.useEffect(() => {
    void loadData(false);
    const service = getPortalService();
    if (service.mode !== "api") return;
    const intervalId = window.setInterval(() => {
      void loadData(true);
    }, 5_000);
    return () => window.clearInterval(intervalId);
  }, [loadData]);

  const columns: DataTableColumn<PortalPatientSummary>[] = [
    {
      key: "patient",
      header: "Patient & Household",
      sortable: true,
      sortValue: (row) => row.fullName,
      render: (row) => (
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <Link
              href={`/doctor/patients/${row.id}`}
              className="font-semibold text-ink hover:text-teal hover:underline"
            >
              {row.fullName}
            </Link>
            {row.isNewSyncAlert ? <Badge variant="critical">NEW</Badge> : null}
          </div>
          <p className="text-xs text-ink-secondary">
            {row.ageSummary} • {row.gender} • {row.householdLabel}
          </p>
        </div>
      ),
    },
    {
      key: "location",
      header: "Village & ASHA",
      sortable: true,
      sortValue: (row) => row.villageName,
      render: (row) => (
        <div className="space-y-0.5 text-xs">
          <p className="font-medium text-ink">{row.villageName}</p>
          <p className="text-ink-muted">ASHA: {row.assignedAshaName}</p>
        </div>
      ),
    },
    {
      key: "risk",
      header: "Rule Risk & Evidence",
      sortable: true,
      sortValue: (row) => {
        const order: Record<ScreeningRiskLevel, number> = {
          RED: 0,
          ORANGE: 1,
          AMBER: 2,
          GREEN: 3,
        };
        return order[row.latestScreeningRiskLevel];
      },
      render: (row) => (
        <div className="space-y-1 max-w-xs">
          <ScreeningRiskBadge level={row.latestScreeningRiskLevel} />
          <p className="text-xs text-ink-secondary line-clamp-2">
            {row.latestReasons[0] ?? "Routine screening"}
          </p>
        </div>
      ),
    },
    {
      key: "vitals",
      header: "Latest Vitals",
      render: (row) => <span className="text-xs font-medium text-ink">{row.latestVitalsSummary}</span>,
    },
    {
      key: "referral",
      header: "Referral Status",
      sortable: true,
      sortValue: (row) => row.referralStatus,
      render: (row) => (
        <div className="space-y-1">
          <Badge
            variant={
              row.referralStatus === "NEW"
                ? "critical"
                : row.referralStatus === "TREATED"
                ? "success"
                : "info"
            }
          >
            {REFERRAL_LABELS[row.referralStatus]}
          </Badge>
          <p className="text-[11px] text-ink-muted">
            {new Date(row.latestVisitAtUtc).toLocaleDateString("en-IN", {
              day: "2-digit",
              month: "short",
            })}
          </p>
        </div>
      ),
    },
    {
      key: "action",
      header: "Action",
      align: "right",
      render: (row) => (
        <Link
          href={`/doctor/patients/${row.id}`}
          className="inline-flex items-center rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink hover:bg-surface-muted"
        >
          Inspect
        </Link>
      ),
    },
  ];

  const resetFilters = () => {
    setSearch("");
    setRiskLevel("ALL");
    setCategory("ALL");
    setVillageId("");
    setReferralStatus("ALL");
    setDateFrom("");
    setDateTo("");
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-ink">{title}</h1>
          <p className="mt-1 text-sm text-ink-secondary">{description}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={resetFilters}>
            Clear Filters
          </Button>
          <Button variant="secondary" size="sm" onClick={() => void loadData()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Filters Card */}
      <Card>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <Input
              label="Search patient, household, ASHA, village"
              placeholder="e.g. Sunita, HH-014, Ramnagar..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select
            label="Risk Tier"
            value={riskLevel}
            onChange={(e) => setRiskLevel(e.target.value as ScreeningRiskLevel | "ALL")}
            options={[
              { value: "ALL", label: "All Risk Levels" },
              { value: "RED", label: "RED — Urgent" },
              { value: "ORANGE", label: "ORANGE — Prompt Review" },
              { value: "AMBER", label: "AMBER — Recheck" },
              { value: "GREEN", label: "GREEN — Routine" },
            ]}
          />
          <Select
            label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value as ScreeningCategoryCode | "ALL")}
            options={[
              { value: "ALL", label: "All Categories" },
              { value: "PREGNANT", label: "Pregnant / Postpartum" },
              { value: "CHILD_UNDER_5", label: "Child Under 5" },
              { value: "ELDERLY", label: "Older Adult (65+)" },
              { value: "CHRONIC_BP", label: "BP Screening" },
              { value: "CHRONIC_DIABETES", label: "Glucose Screening" },
              { value: "GENERAL", label: "General Screening" },
            ]}
          />
          <Select
            label="Village"
            value={villageId}
            onChange={(e) => setVillageId(e.target.value)}
            options={villages.length > 0 ? villages : [{ value: "", label: "All Villages" }]}
          />
          <Select
            label="Referral Status"
            value={referralStatus}
            onChange={(e) => setReferralStatus(e.target.value as ReferralStatus | "ALL")}
            options={[
              { value: "ALL", label: "All Statuses" },
              { value: "NEW", label: "New Alert" },
              { value: "REVIEWED", label: "Reviewed" },
              { value: "REFERRED", label: "Referred" },
              { value: "TREATED", label: "Treated" },
            ]}
          />
          <Input
            label="Visit From"
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
          />
          <Input
            label="Visit To"
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
          />
          <div className="sm:col-span-2 lg:col-span-4 flex items-end">
            <div className="inline-flex items-center gap-2 rounded-lg border border-border-subtle bg-canvas px-3 py-2 text-xs text-ink-secondary">
              <Search className="h-3.5 w-3.5 text-teal" />
              Showing <strong>{patients.length}</strong> patient record(s) matching current filters.
            </div>
          </div>
        </CardContent>
      </Card>

      {error ? (
        <AlertBanner
          variant="critical"
          title="Could not load patient queue"
          description={error}
        />
      ) : (
        <DataTable
          data={patients}
          columns={columns}
          getRowKey={(row) => row.id}
          isLoading={loading}
          emptyTitle="No patients match the selected filters"
          emptyDescription="Reset filters or expand the visit date range to inspect additional synthetic records."
        />
      )}
    </div>
  );
}
