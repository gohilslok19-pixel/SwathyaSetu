import * as React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudOff,
  Clock,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { RiskLevel, ScreeningRiskLevel, SyncStatus } from "@/types/domain";

export type BadgeVariant =
  "neutral" | "info" | "success" | "warning" | "critical" | "navy" | "teal";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  icon?: React.ReactNode;
}

const badgeVariantStyles: Record<BadgeVariant, string> = {
  neutral: "bg-surface-muted text-ink-secondary border-border-subtle",
  info: "bg-info-bg text-info-text border-info-border",
  success: "bg-risk-normal-bg text-risk-normal-text border-risk-normal-border",
  warning: "bg-risk-warning-bg text-risk-warning-text border-risk-warning-border",
  critical: "bg-risk-critical-bg text-risk-critical-text border-risk-critical-border",
  navy: "bg-navy-subtle text-navy border-slate-300",
  teal: "bg-teal-subtle text-teal border-teal-200",
};

/**
 * Pill badge with border and optional leading icon.
 */
export function Badge({ className, variant = "neutral", icon, children, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-5 whitespace-nowrap",
        badgeVariantStyles[variant],
        className
      )}
      {...props}
    >
      {icon ? (
        <span className="shrink-0" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span>{children}</span>
    </span>
  );
}

const riskConfig: Record<
  RiskLevel,
  {
    label: string;
    variant: BadgeVariant;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  NORMAL: {
    label: "Normal",
    variant: "success",
    Icon: CheckCircle2,
  },
  WARNING: {
    label: "Warning",
    variant: "warning",
    Icon: AlertTriangle,
  },
  CRITICAL: {
    label: "Critical",
    variant: "critical",
    Icon: ShieldAlert,
  },
};

export interface RiskBadgeProps {
  level: RiskLevel;
  /** Optional explicit rule reason shown alongside the badge so risk is never communicated by color alone. */
  reason?: string;
  className?: string;
}

/**
 * Clinical screening risk indicator.
 * Always pairs semantic color with an icon, text label, and optional explanatory reason.
 */
export function RiskBadge({ level, reason, className }: RiskBadgeProps) {
  const { label, variant, Icon } = riskConfig[level];

  return (
    <div className={cn("inline-flex flex-wrap items-center gap-2", className)}>
      <Badge variant={variant} icon={<Icon className="h-3.5 w-3.5" />}>
        {label}
      </Badge>
      {reason ? <span className="text-xs text-ink-secondary">{reason}</span> : null}
    </div>
  );
}

const screeningRiskConfig: Record<
  ScreeningRiskLevel,
  {
    label: string;
    variant: BadgeVariant;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  GREEN: {
    label: "GREEN — Routine",
    variant: "success",
    Icon: CheckCircle2,
  },
  AMBER: {
    label: "AMBER — Recheck / Monitor",
    variant: "warning",
    Icon: Clock,
  },
  ORANGE: {
    label: "ORANGE — Prompt Review",
    variant: "warning",
    Icon: AlertTriangle,
  },
  RED: {
    label: "RED — Urgent / Emergency",
    variant: "critical",
    Icon: ShieldAlert,
  },
};

export interface ScreeningRiskBadgeProps {
  level: ScreeningRiskLevel;
  reason?: string;
  className?: string;
}

/**
 * Four-tier age-aware & activity-aware screening risk badge (never color alone).
 */
export function ScreeningRiskBadge({ level, reason, className }: ScreeningRiskBadgeProps) {
  const { label, variant, Icon } = screeningRiskConfig[level];

  return (
    <div className={cn("inline-flex flex-wrap items-center gap-2", className)}>
      <Badge variant={variant} icon={<Icon className="h-3.5 w-3.5" />}>
        {label}
      </Badge>
      {reason ? <span className="text-xs text-ink-secondary">{reason}</span> : null}
    </div>
  );
}

const syncConfig: Record<
  SyncStatus,
  {
    label: string;
    variant: BadgeVariant;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  LOCAL_ONLY: {
    label: "Local on device",
    variant: "neutral",
    Icon: CloudOff,
  },
  PENDING_SYNC: {
    label: "Pending sync",
    variant: "warning",
    Icon: Clock,
  },
  SYNCED: {
    label: "Server synced",
    variant: "info",
    Icon: Cloud,
  },
  SYNC_FAILED: {
    label: "Sync retry needed",
    variant: "critical",
    Icon: RefreshCw,
  },
};

export interface SyncStatusBadgeProps {
  status: SyncStatus;
  className?: string;
}

/**
 * Distinguishes local offline records from server-acknowledged synced records.
 */
export function SyncStatusBadge({ status, className }: SyncStatusBadgeProps) {
  const { label, variant, Icon } = syncConfig[status];
  return (
    <Badge variant={variant} icon={<Icon className="h-3.5 w-3.5" />} className={className}>
      {label}
    </Badge>
  );
}
