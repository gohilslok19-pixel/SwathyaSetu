"use client";

import * as React from "react";
import { Sidebar, type NavItem } from "./Sidebar";
import { Topbar } from "./Topbar";

export interface AppShellProps {
  navItems: NavItem[];
  activeNavId: string;
  topbarTitle: string;
  roleLabel?: string;
  userName?: string;
  onNotificationClick?: () => void;
  notificationCount?: number;
  topbarRightSlot?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Shared responsive application shell combining Sidebar, Topbar, and main content area.
 */
export function AppShell({
  navItems,
  activeNavId,
  topbarTitle,
  roleLabel,
  userName,
  onNotificationClick,
  notificationCount,
  topbarRightSlot,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = React.useState(false);

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      <Sidebar
        items={navItems}
        activeId={activeNavId}
        roleLabel={roleLabel}
        userName={userName}
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          title={topbarTitle}
          onOpenMobileMenu={() => setMobileOpen(true)}
          onNotificationClick={onNotificationClick}
          notificationCount={notificationCount}
          rightSlot={topbarRightSlot}
        />
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
