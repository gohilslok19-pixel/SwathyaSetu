import * as React from "react";
import { AlertCircle, Inbox, WifiOff } from "lucide-react";
import { cn } from "@/lib/utils";

export type EmptyStateVariant = "empty" | "error" | "offline";

export interface EmptyStateProps {
  variant?: EmptyStateVariant;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

const emptyIcons: Record<EmptyStateVariant, React.ComponentType<{ className?: string }>> = {
  empty: Inbox,
  error: AlertCircle,
  offline: WifiOff,
};

/**
 * Standardized empty, error, or offline fallback view.
 */
export function EmptyState({
  variant = "empty",
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  const Icon = emptyIcons[variant];

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-dashed border-border-strong bg-canvas/60 px-6 py-10 text-center",
        className
      )}
    >
      <div
        className={cn(
          "flex h-12 w-12 items-center justify-center rounded-full",
          variant === "error"
            ? "bg-risk-critical-bg text-risk-critical-text"
            : variant === "offline"
              ? "bg-risk-warning-bg text-risk-warning-text"
              : "bg-surface-muted text-ink-secondary"
        )}
        aria-hidden="true"
      >
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-sm font-semibold text-ink">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-ink-secondary">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
