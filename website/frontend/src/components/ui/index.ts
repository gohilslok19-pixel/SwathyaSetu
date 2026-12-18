/**
 * SwasthSetu Shared UI Component Primitives
 *
 * All components enforce healthcare SaaS contrast, keyboard accessibility,
 * non-color-only status/risk indicators, and responsive behavior.
 */

export { AlertBanner, type AlertBannerProps, type AlertBannerVariant } from "./AlertBanner";
export {
  Badge,
  RiskBadge,
  ScreeningRiskBadge,
  SyncStatusBadge,
  type BadgeProps,
  type BadgeVariant,
  type RiskBadgeProps,
  type ScreeningRiskBadgeProps,
  type SyncStatusBadgeProps,
} from "./Badge";
export { Button, type ButtonProps, type ButtonSize, type ButtonVariant } from "./Button";
export {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  StatCard,
  type StatCardProps,
} from "./Card";
export { DataTable, type DataTableColumn, type DataTableProps } from "./DataTable";
export { Dialog, type DialogProps } from "./Dialog";
export { EmptyState, type EmptyStateProps, type EmptyStateVariant } from "./EmptyState";
export {
  Input,
  Select,
  Textarea,
  type InputProps,
  type SelectOption,
  type SelectProps,
  type TextareaProps,
} from "./Input";
export { ToastProvider, useToast, type ToastInput, type ToastVariant } from "./Toast";
