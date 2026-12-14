import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Surface container card following clean healthcare SaaS contrast guidelines.
 */
export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-xl border border-border-subtle bg-surface text-ink shadow-xs",
        className
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("flex flex-col gap-1 border-b border-border-subtle px-5 py-4", className)}
      {...props}
    />
  );
}

export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h2 className={cn("text-base font-semibold tracking-tight text-ink", className)} {...props} />
  );
}

export function CardDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("text-sm text-ink-secondary", className)} {...props} />;
}

export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-5", className)} {...props} />;
}

export function CardFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 border-t border-border-subtle bg-canvas/50 px-5 py-3 rounded-b-xl",
        className
      )}
      {...props}
    />
  );
}

export interface StatCardProps {
  label: string;
  value: string | number;
  helperText?: string;
  icon?: React.ReactNode;
  accent?: "navy" | "teal" | "warning" | "critical" | "normal";
  className?: string;
}

const accentStyles: Record<NonNullable<StatCardProps["accent"]>, string> = {
  navy: "bg-navy-subtle text-navy",
  teal: "bg-teal-subtle text-teal",
  normal: "bg-risk-normal-bg text-risk-normal-text",
  warning: "bg-risk-warning-bg text-risk-warning-text",
  critical: "bg-risk-critical-bg text-risk-critical-text",
};

/**
 * KPI metric card for Doctor and Supervisor overview dashboards.
 */
export function StatCard({
  label,
  value,
  helperText,
  icon,
  accent = "navy",
  className,
}: StatCardProps) {
  return (
    <Card className={cn("p-5", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">{label}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-ink">{value}</p>
          {helperText ? <p className="mt-1 text-xs text-ink-secondary">{helperText}</p> : null}
        </div>
        {icon ? (
          <div
            className={cn(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
              accentStyles[accent]
            )}
            aria-hidden="true"
          >
            {icon}
          </div>
        ) : null}
      </div>
    </Card>
  );
}
