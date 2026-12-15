"use client";

import * as React from "react";
import Link from "next/link";
import { LogOut, PanelLeftClose, PanelLeftOpen, ShieldCheck, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface NavItem {
  id: string;
  label: string;
  href: string;
  icon: React.ReactNode;
  badge?: string;
  badgeTone?: "neutral" | "critical" | "warning";
  disabled?: boolean;
  disabledReason?: string;
}

export interface SidebarProps {
  items: NavItem[];
  activeId: string;
  roleLabel?: string;
  userName?: string;
  portalSubtitle?: string;
  profileHref?: string;
  onLogout?: () => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

/**
 * Collapsible white clinical/operations navigation sidebar matching SwasthSetu SaaS specs.
 */
export function Sidebar({
  items,
  activeId,
  roleLabel = "Authorized Staff",
  userName = "SwasthSetu User",
  portalSubtitle = "Rural Health Portal",
  profileHref,
  onLogout,
  mobileOpen,
  onMobileClose,
}: SidebarProps) {
  const [collapsed, setCollapsed] = React.useState(false);

  React.useEffect(() => {
    if (!mobileOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onMobileClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [mobileOpen, onMobileClose]);

  const initials = React.useMemo(
    () =>
      userName
        .split(" ")
        .filter((part) => !part.endsWith("."))
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? "")
        .join("") || "SS",
    [userName]
  );

  const renderNavContent = (isCollapsedDesktop: boolean) => (
    <div className="flex h-full flex-col border-r border-border-subtle bg-surface text-ink">
      {/* Brand + Collapse Toggle */}
      <div className="flex h-16 items-center justify-between gap-2 border-b border-border-subtle px-4">
        <Link
          href="/"
          className={cn(
            "flex items-center gap-2.5 min-w-0",
            isCollapsedDesktop ? "mx-auto justify-center" : ""
          )}
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal text-white shadow-xs">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          {!isCollapsedDesktop ? (
            <div className="min-w-0">
              <span className="block truncate font-display text-sm font-bold tracking-tight text-ink">
                SwasthSetu
              </span>
              <span className="block truncate text-[11px] font-medium text-ink-muted">
                {portalSubtitle}
              </span>
            </div>
          ) : null}
        </Link>

        <button
          type="button"
          onClick={() => setCollapsed((prev) => !prev)}
          aria-label={isCollapsedDesktop ? "Expand sidebar" : "Collapse sidebar"}
          className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink lg:inline-flex cursor-pointer"
        >
          {isCollapsedDesktop ? (
            <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
          ) : (
            <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={onMobileClose}
          aria-label="Close navigation menu"
          className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-muted hover:text-ink lg:hidden cursor-pointer"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav aria-label="Primary navigation" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {items.map((item) => {
          const isActive = item.id === activeId;

          if (item.disabled) {
            return (
              <div
                key={item.id}
                aria-disabled="true"
                title={item.disabledReason ?? "Planned module"}
                className="flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm text-ink-muted/70 cursor-not-allowed select-none"
              >
                <span className="flex items-center gap-3 truncate">
                  <span className="shrink-0 opacity-60" aria-hidden="true">
                    {item.icon}
                  </span>
                  {!isCollapsedDesktop ? <span className="truncate">{item.label}</span> : null}
                </span>
              </div>
            );
          }

          const badgeClass =
            item.badgeTone === "critical"
              ? "bg-[#D93636] text-white"
              : item.badgeTone === "warning"
                ? "bg-risk-warning-bg text-risk-warning-text"
                : "bg-surface-muted text-ink-secondary";

          return (
            <Link
              key={item.id}
              href={item.href}
              onClick={onMobileClose}
              title={isCollapsedDesktop ? item.label : undefined}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm transition-colors duration-150",
                isCollapsedDesktop ? "justify-center px-2" : "",
                isActive
                  ? "bg-teal-subtle font-semibold text-navy"
                  : "font-medium text-ink-muted hover:bg-surface-muted hover:text-ink"
              )}
            >
              <span className="flex items-center gap-3 truncate">
                <span
                  className={cn("shrink-0", isActive ? "text-teal" : "text-ink-muted")}
                  aria-hidden="true"
                >
                  {item.icon}
                </span>
                {!isCollapsedDesktop ? <span className="truncate">{item.label}</span> : null}
              </span>
              {!isCollapsedDesktop && item.badge ? (
                <span
                  className={cn(
                    "inline-flex min-w-5 h-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums",
                    badgeClass
                  )}
                >
                  {item.badge}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      {/* Bottom User Card & Logout */}
      <div className="border-t border-border-subtle p-3 space-y-1">
        {profileHref ? (
          <Link
            href={profileHref}
            onClick={onMobileClose}
            className="flex items-center gap-2.5 rounded-xl p-2 hover:bg-surface-muted transition-colors"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-subtle font-display text-xs font-bold text-navy border border-teal/20">
              {initials}
            </div>
            {!isCollapsedDesktop ? (
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">{userName}</p>
                <p className="truncate text-xs text-ink-muted">{roleLabel}</p>
              </div>
            ) : null}
          </Link>
        ) : (
          <div className="flex items-center gap-2.5 p-2">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-subtle font-display text-xs font-bold text-navy border border-teal/20">
              {initials}
            </div>
            {!isCollapsedDesktop ? (
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">{userName}</p>
                <p className="truncate text-xs text-ink-muted">{roleLabel}</p>
              </div>
            ) : null}
          </div>
        )}

        {onLogout ? (
          <button
            type="button"
            onClick={onLogout}
            className={cn(
              "flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink-muted hover:bg-risk-critical-bg hover:text-risk-critical-text transition-colors cursor-pointer",
              isCollapsedDesktop ? "justify-center px-2" : ""
            )}
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!isCollapsedDesktop ? <span>Logout</span> : null}
          </button>
        ) : null}
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={cn(
          "hidden shrink-0 transition-[width] duration-200 lg:block sticky top-0 h-screen",
          collapsed ? "w-20" : "w-64"
        )}
      >
        {renderNavContent(collapsed)}
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-ink/40"
            onClick={onMobileClose}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] shadow-xl">
            {renderNavContent(false)}
          </aside>
        </div>
      ) : null}
    </>
  );
}
