import * as React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Visual hierarchy variant aligned with SwasthSetu healthcare palette. */
  variant?: ButtonVariant;
  /** Control height and padding scale. */
  size?: ButtonSize;
  /** Shows a loading spinner and disables interaction while an action runs. */
  isLoading?: boolean;
  /** Optional icon rendered before button text. */
  leftIcon?: React.ReactNode;
  /** Optional icon rendered after button text. */
  rightIcon?: React.ReactNode;
}

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    "bg-navy text-white hover:bg-navy-hover border border-transparent shadow-xs disabled:bg-slate-300 disabled:text-slate-500",
  secondary:
    "bg-teal text-white hover:bg-teal-hover border border-transparent shadow-xs disabled:bg-slate-300 disabled:text-slate-500",
  outline:
    "bg-surface text-ink border border-border-strong hover:bg-surface-muted disabled:bg-slate-50 disabled:text-slate-400",
  ghost:
    "bg-transparent text-ink-secondary hover:bg-surface-muted hover:text-ink border border-transparent disabled:text-slate-400",
  danger:
    "bg-risk-critical-text text-white hover:bg-red-800 border border-transparent shadow-xs disabled:bg-slate-300 disabled:text-slate-500",
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-xs gap-1.5 rounded-md",
  md: "h-10 px-4 text-sm gap-2 rounded-lg",
  lg: "h-11 px-5 text-base gap-2 rounded-lg",
};

/**
 * Accessible button component supporting loading state, icons, and disabled styling.
 */
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      isLoading = false,
      disabled,
      leftIcon,
      rightIcon,
      type = "button",
      children,
      ...props
    },
    ref
  ) => {
    const isDisabled = Boolean(disabled || isLoading);

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={isLoading || undefined}
        className={cn(
          "inline-flex items-center justify-center font-medium transition-colors select-none cursor-pointer disabled:cursor-not-allowed",
          variantStyles[variant],
          sizeStyles[size],
          className
        )}
        {...props}
      >
        {isLoading ? (
          <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
        ) : leftIcon ? (
          <span className="shrink-0" aria-hidden="true">
            {leftIcon}
          </span>
        ) : null}
        <span>{children}</span>
        {!isLoading && rightIcon ? (
          <span className="shrink-0" aria-hidden="true">
            {rightIcon}
          </span>
        ) : null}
      </button>
    );
  }
);

Button.displayName = "Button";
