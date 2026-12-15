"use client";

import * as React from "react";
import { Bell, Calendar, ChevronRight, Menu, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { publicConfig } from "@/lib/env";

export interface TopbarProps {
  title: string;
  facilityBreadcrumb?: string;
  onOpenMobileMenu: () => void;
  onNotificationClick?: () => void;
  notificationCount?: number;
  rightSlot?: React.ReactNode;
}

/**
 * Sticky 64px top bar matching SwasthSetu clinical & operations headers.
 */
export function Topbar({
  title,
  facilityBreadcrumb,
  onOpenMobileMenu,
  onNotificationClick,
  notificationCount = 0,
  rightSlot,
}: TopbarProps) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border-subtle bg-surface px-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border-subtle bg-surface text-ink hover:bg-surface-muted lg:hidden cursor-pointer"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="flex min-w-0 items-center gap-1.5 text-sm">
          {facilityBreadcrumb ? (
            <>
              <span className="hidden truncate text-ink-muted sm:inline">
                {facilityBreadcrumb}
              </span>
              <ChevronRight
                className="hidden h-4 w-4 shrink-0 text-ink-muted sm:inline"
                aria-hidden="true"
              />
            </>
          ) : null}
          <p className="truncate font-semibold text-ink">{title}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-2.5">
        <span className="hidden items-center gap-1.5 rounded-full border border-border-subtle bg-canvas px-3 py-1.5 text-xs font-medium text-ink-secondary md:inline-flex">
          <Calendar className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
          <span>Last 7 Days</span>
        </span>

        <span className="hidden items-center gap-1.5 rounded-full border border-border-subtle bg-surface-muted px-3 py-1.5 text-xs font-medium text-ink-secondary xl:inline-flex">
          <RefreshCw className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
          <span>Last data received: 10 mins ago</span>
        </span>

        {publicConfig.enableDemoBanner ? (
          <Badge variant="neutral" className="hidden sm:inline-flex">
            Demo Data
          </Badge>
        ) : null}

        <button
          type="button"
          onClick={onNotificationClick}
          disabled={!onNotificationClick}
          aria-label={`Notifications (${notificationCount} unread)`}
          className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-border-subtle bg-surface text-ink-secondary hover:bg-surface-muted hover:text-ink disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
          {notificationCount > 0 ? (
            <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#D93636] px-1 text-[10px] font-bold text-white ring-2 ring-surface tabular-nums">
              {notificationCount}
            </span>
          ) : null}
        </button>

        {rightSlot}
      </div>
    </header>
  );
}
