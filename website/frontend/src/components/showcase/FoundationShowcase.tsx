"use client";

import * as React from "react";
import {
  Activity,
  Bell,
  ClipboardList,
  Component,
  LayoutDashboard,
  Lock,
  ShieldCheck,
  Stethoscope,
  Users,
} from "lucide-react";
import { AppShell, PageHeader, type NavItem } from "@/components/layout";
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  DataTable,
  Dialog,
  EmptyState,
  Input,
  RiskBadge,
  Select,
  StatCard,
  SyncStatusBadge,
  Textarea,
  useToast,
  type DataTableColumn,
} from "@/components/ui";
import { publicConfig } from "@/lib/env";
import type { RiskLevel, SyncStatus } from "@/types/domain";

interface ComponentPreviewRow {
  id: string;
  label: string;
  category: string;
  risk: RiskLevel;
  riskReason: string;
  syncStatus: SyncStatus;
  ruleVersion: string;
}

const PREVIEW_ROWS: ComponentPreviewRow[] = [
  {
    id: "preview-1",
    label: "Schema Preview A",
    category: "Category Slot A",
    risk: "CRITICAL",
    riskReason: "Configured critical rule reason placeholder",
    syncStatus: "PENDING_SYNC",
    ruleVersion: "rules-placeholder-v0",
  },
  {
    id: "preview-2",
    label: "Schema Preview B",
    category: "Category Slot B",
    risk: "WARNING",
    riskReason: "Configured warning rule reason placeholder",
    syncStatus: "LOCAL_ONLY",
    ruleVersion: "rules-placeholder-v0",
  },
  {
    id: "preview-3",
    label: "Schema Preview C",
    category: "Category Slot C",
    risk: "NORMAL",
    riskReason: "Within configured reference parameters",
    syncStatus: "SYNCED",
    ruleVersion: "rules-placeholder-v0",
  },
];

const NAV_ITEMS: NavItem[] = [
  {
    id: "foundation",
    label: "UI Foundation",
    href: "/",
    icon: <Component className="h-4 w-4" />,
    badge: "Phase 0",
  },
  {
    id: "login",
    label: "Common Login & RBAC",
    href: "#phase-1",
    icon: <Lock className="h-4 w-4" />,
    badge: "Phase 1",
    disabled: true,
    disabledReason: "Scheduled for Phase 1: Authentication, RBAC, and shared shell",
  },
  {
    id: "doctor",
    label: "Doctor Dashboard",
    href: "#phase-2",
    icon: <Stethoscope className="h-4 w-4" />,
    badge: "Phase 2",
    disabled: true,
    disabledReason: "Scheduled for Phase 2: Doctor clinical workflows",
  },
  {
    id: "supervisor",
    label: "Supervisor Dashboard",
    href: "#phase-3",
    icon: <Users className="h-4 w-4" />,
    badge: "Phase 3",
    disabled: true,
    disabledReason: "Scheduled for Phase 3: Supervisor operational monitoring",
  },
];

/**
 * Interactive Phase 0 UI kit & responsive shell preview.
 * Uses strictly non-clinical schema placeholders (no real patient data or invented medical thresholds).
 */
export function FoundationShowcase() {
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [tableMode, setTableMode] = React.useState<"populated" | "loading" | "empty">("populated");
  const [sampleName, setSampleName] = React.useState("");
  const [sampleRole, setSampleRole] = React.useState("DOCTOR");
  const [sampleNotes, setSampleNotes] = React.useState("");
  const [inputError, setInputError] = React.useState<string | undefined>(undefined);

  const columns: DataTableColumn<ComponentPreviewRow>[] = [
    {
      key: "label",
      header: "Preview Entry",
      sortable: true,
      sortValue: (row) => row.label,
      render: (row) => (
        <div>
          <p className="font-medium text-ink">{row.label}</p>
          <p className="text-xs text-ink-muted">{row.category}</p>
        </div>
      ),
    },
    {
      key: "risk",
      header: "Risk Indicator",
      sortable: true,
      sortValue: (row) => row.risk,
      render: (row) => <RiskBadge level={row.risk} reason={row.riskReason} />,
    },
    {
      key: "sync",
      header: "Sync Lifecycle",
      sortable: true,
      sortValue: (row) => row.syncStatus,
      render: (row) => <SyncStatusBadge status={row.syncStatus} />,
    },
    {
      key: "ruleVersion",
      header: "Rule Version",
      render: (row) => (
        <code className="rounded bg-surface-muted px-2 py-0.5 font-mono text-xs text-ink-secondary">
          {row.ruleVersion}
        </code>
      ),
    },
  ];

  const handleValidateForm = (event: React.FormEvent) => {
    event.preventDefault();
    if (!sampleName.trim()) {
      setInputError("Please enter a sample label to verify validation styling.");
      toast({
        title: "Validation failed",
        description: "Sample input cannot be empty.",
        variant: "warning",
      });
      return;
    }
    setInputError(undefined);
    toast({
      title: "Form primitive verified",
      description: `Validated "${sampleName.trim()}" (${sampleRole}). No data persisted in Phase 0.`,
      variant: "success",
    });
  };

  return (
    <AppShell
      navItems={NAV_ITEMS}
      activeNavId="foundation"
      topbarTitle="Phase 0 — Design System & Product Shell"
      roleLabel={`Data Mode: ${publicConfig.dataMode.toUpperCase()}`}
      userName="SwasthSetu Foundation"
    >
      <div className="space-y-6">
        <PageHeader
          title="SwasthSetu UI Foundation"
          description="Reusable, accessible component primitives and responsive layout shell for Phases 1–4. No clinical thresholds or patient records are included."
          actions={
            <>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Bell className="h-4 w-4" />}
                onClick={() =>
                  toast({
                    title: "Toast notification pattern",
                    description: "Accessible aria-live feedback ready for user actions.",
                    variant: "info",
                  })
                }
              >
                Trigger Toast
              </Button>
              <Button variant="primary" size="sm" onClick={() => setDialogOpen(true)}>
                Open Dialog
              </Button>
            </>
          }
        />

        <AlertBanner
          variant="info"
          title="Phase 0 Foundation Active"
          description="Authentication, Doctor Dashboard, and Supervisor Dashboard are intentionally locked until their respective phases are approved."
          action={
            <Badge variant="navy" icon={<ShieldCheck className="h-3.5 w-3.5" />}>
              Strict TypeScript + Tailwind v4
            </Badge>
          }
        />

        {/* Stat Cards Preview */}
        <section aria-labelledby="kpi-section-heading" className="space-y-3">
          <h2
            id="kpi-section-heading"
            className="text-sm font-semibold uppercase tracking-wider text-ink-muted"
          >
            KPI Stat Card Primitives (Schema Placeholders)
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Shell Status"
              value="Ready"
              helperText="Responsive sidebar & topbar"
              accent="navy"
              icon={<LayoutDashboard className="h-5 w-5" />}
            />
            <StatCard
              label="UI Primitives"
              value="9 Modules"
              helperText="Buttons, inputs, badges, tables, dialogs"
              accent="teal"
              icon={<Component className="h-5 w-5" />}
            />
            <StatCard
              label="Risk Semantics"
              value="3 States"
              helperText="Icon + text + reason (no color-only)"
              accent="warning"
              icon={<Activity className="h-5 w-5" />}
            />
            <StatCard
              label="Sync Lifecycle"
              value="4 States"
              helperText="Local, pending, synced, retry"
              accent="normal"
              icon={<ClipboardList className="h-5 w-5" />}
            />
          </div>
        </section>

        {/* Badges & Banners */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Risk &amp; Sync Badges</CardTitle>
              <CardDescription>
                Semantic states always pair color with icon and descriptive text.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  Risk Levels
                </p>
                <div className="flex flex-col gap-2">
                  <RiskBadge level="NORMAL" reason="Placeholder: within configured bounds" />
                  <RiskBadge level="WARNING" reason="Placeholder: review recommended by rule" />
                  <RiskBadge
                    level="CRITICAL"
                    reason="Placeholder: urgent escalation rule triggered"
                  />
                </div>
              </div>
              <div className="space-y-2 border-t border-border-subtle pt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  Offline Sync States
                </p>
                <div className="flex flex-wrap gap-2">
                  <SyncStatusBadge status="LOCAL_ONLY" />
                  <SyncStatusBadge status="PENDING_SYNC" />
                  <SyncStatusBadge status="SYNCED" />
                  <SyncStatusBadge status="SYNC_FAILED" />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Form Primitives */}
          <Card>
            <CardHeader>
              <CardTitle>Accessible Form Primitives</CardTitle>
              <CardDescription>
                Associated labels, required markers, hints, and inline validation alerts.
              </CardDescription>
            </CardHeader>
            <form onSubmit={handleValidateForm}>
              <CardContent className="space-y-4">
                <Input
                  label="Sample Label"
                  placeholder="Enter any non-sensitive test text"
                  required
                  value={sampleName}
                  onChange={(e) => {
                    setSampleName(e.target.value);
                    if (inputError) setInputError(undefined);
                  }}
                  error={inputError}
                  hint="Validates non-empty input using accessible aria-invalid and role=alert."
                />
                <Select
                  label="Target Role Preview"
                  value={sampleRole}
                  onChange={(e) => setSampleRole(e.target.value)}
                  options={[
                    { value: "DOCTOR", label: "Doctor (Phase 2)" },
                    { value: "SUPERVISOR", label: "Supervisor (Phase 3)" },
                  ]}
                  hint="In Phase 1, role is returned strictly by authenticated session—never selected by user."
                />
                <Textarea
                  label="Notes Field Preview"
                  placeholder="Optional multi-line input..."
                  value={sampleNotes}
                  onChange={(e) => setSampleNotes(e.target.value)}
                  rows={2}
                />
              </CardContent>
              <CardFooter>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSampleName("");
                    setSampleNotes("");
                    setInputError(undefined);
                  }}
                >
                  Reset
                </Button>
                <div className="flex items-center gap-2">
                  <Button type="button" variant="outline" size="sm" disabled>
                    Disabled (Phase 1+)
                  </Button>
                  <Button type="submit" variant="secondary" size="sm">
                    Validate Form
                  </Button>
                </div>
              </CardFooter>
            </form>
          </Card>
        </div>

        {/* DataTable & States */}
        <Card>
          <CardHeader className="sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Sortable DataTable &amp; Async States</CardTitle>
              <CardDescription>
                Supports column sorting, loading skeletons, and empty/offline fallbacks.
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2 pt-2 sm:pt-0">
              <Button
                size="sm"
                variant={tableMode === "populated" ? "primary" : "outline"}
                onClick={() => setTableMode("populated")}
              >
                Populated
              </Button>
              <Button
                size="sm"
                variant={tableMode === "loading" ? "primary" : "outline"}
                onClick={() => setTableMode("loading")}
              >
                Loading
              </Button>
              <Button
                size="sm"
                variant={tableMode === "empty" ? "primary" : "outline"}
                onClick={() => setTableMode("empty")}
              >
                Empty
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <DataTable
              data={tableMode === "empty" ? [] : PREVIEW_ROWS}
              columns={columns}
              getRowKey={(row) => row.id}
              isLoading={tableMode === "loading"}
              caption="Phase 0 UI table component preview"
              emptyTitle="No preview entries shown"
              emptyDescription="Toggle back to Populated above to inspect sortable rows."
            />
            <EmptyState
              variant="offline"
              title="Offline / Unavailable State Pattern"
              description="Standardized fallback block for offline device warnings or failed API responses."
              action={
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    toast({
                      title: "Retry triggered",
                      description: "Sample retry handler invoked.",
                      variant: "info",
                    })
                  }
                >
                  Retry Action
                </Button>
              }
            />
          </CardContent>
        </Card>
      </div>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title="Accessible Confirmation Dialog"
        description="Supports Escape key dismissal, backdrop click, and locked background scroll."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setDialogOpen(false);
                toast({
                  title: "Dialog action confirmed",
                  description: "Confirmation pattern verified.",
                  variant: "success",
                });
              }}
            >
              Confirm
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-secondary">
          This reusable modal pattern will be used in Phases 1–3 for referral confirmations, doctor
          camp assignments, and advisory broadcasts.
        </p>
      </Dialog>
    </AppShell>
  );
}
