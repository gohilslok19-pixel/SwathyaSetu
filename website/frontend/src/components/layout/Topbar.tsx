"use client";

import * as React from "react";
import { Bell, Menu, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { publicConfig } from "@/lib/env";

export interface TopbarProps {
  title: string;
  onOpenMobileMenu: () => void;
  onNotificationClick?: () => void;
  notificationCount?: number;
  rightSlot?: React.ReactNode;
}

/**
 * Sticky application header with mobile menu trigger, demo indicator, and notification slot.
 */
export function Topbar({
  title,
  onOpenMobileMenu,
  onNotificationClick,
  notificationCount = 0,
  rightSlot,
}: TopbarProps) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border-subtle bg-surface/95 px-4 backdrop-blur-xs sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-teal-500/35 bg-gradient-to-br from-white/85 to-teal-50/80 text-teal-800 backdrop-blur-md shadow-xs transition-all duration-200 hover:scale-105 hover:border-teal-500/65 hover:shadow-[0_4px_14px_-2px_rgba(13,148,136,0.35)] active:scale-95 lg:hidden cursor-pointer"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink sm:text-base">{title}</p>
        </div>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3">
        {publicConfig.enableDemoBanner ? (
          <Badge
            variant="warning"
            icon={<ShieldCheck className="h-3.5 w-3.5" />}
            className="hidden sm:inline-flex"
          >
            Dev Preview · Synthetic Only
          </Badge>
        ) : null}

        {rightSlot}

        <button
          type="button"
          onClick={onNotificationClick}
          disabled={!onNotificationClick}
          aria-label={
            onNotificationClick
              ? `Notifications (${notificationCount} unread)`
              : "Notifications available in Phase 1"
          }
          title={
            onNotificationClick
              ? "Open notifications"
              : "Role-scoped notifications will be enabled in Phase 1"
          }
          className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border-subtle bg-surface text-ink-secondary hover:bg-surface-muted hover:text-ink disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
          {notificationCount > 0 ? (
            <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-risk-critical-text px-1 text-[10px] font-bold text-white">
              {notificationCount}
            </span>
          ) : null}
        </button>
      </div>
    </header>
  );
}
