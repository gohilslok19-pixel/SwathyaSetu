import * as React from "react";
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";

export type AlertBannerVariant = "info" | "success" | "warning" | "critical";

export interface AlertBannerProps {
  variant?: AlertBannerVariant;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

const bannerConfig: Record<
  AlertBannerVariant,
  {
    container: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  info: {
    container: "bg-info-bg border-info-border text-info-text",
    Icon: Info,
  },
  success: {
    container: "bg-risk-normal-bg border-risk-normal-border text-risk-normal-text",
    Icon: CheckCircle2,
  },
  warning: {
    container: "bg-risk-warning-bg border-risk-warning-border text-risk-warning-text",
    Icon: AlertTriangle,
  },
  critical: {
    container: "bg-risk-critical-bg border-risk-critical-border text-risk-critical-text",
    Icon: ShieldAlert,
  },
};

/**
 * Inline status/warning banner with icon, clear title, optional guidance text, and action slot.
 */
export function AlertBanner({
  variant = "info",
  title,
  description,
  action,
  className,
}: AlertBannerProps) {
  const { container, Icon } = bannerConfig[variant];

  return (
    <div
      role={variant === "critical" || variant === "warning" ? "alert" : "status"}
      className={cn(
        "flex flex-col gap-3 rounded-xl border px-4 py-3 sm:flex-row sm:items-center sm:justify-between",
        container,
        className
      )}
    >
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
        <div className="space-y-0.5 text-sm">
          <p className="font-semibold">{title}</p>
          {description ? <p className="opacity-90">{description}</p> : null}
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
