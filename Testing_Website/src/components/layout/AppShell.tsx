"use client";

import * as React from "react";
import { Sidebar, type NavItem } from "./Sidebar";
import { Topbar } from "./Topbar";

export interface AppShellProps {
  navItems: NavItem[];
  activeNavId: string;
  topbarTitle: string;
  facilityBreadcrumb?: string;
  portalSubtitle?: string;
  roleLabel?: string;
  userName?: string;
  profileHref?: string;
  onLogout?: () => void;
  onNotificationClick?: () => void;
  notificationCount?: number;
  topbarRightSlot?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Shared responsive application shell combining collapsible Sidebar, Topbar, and content container.
 */
export function AppShell({
  navItems,
  activeNavId,
  topbarTitle,
  facilityBreadcrumb,
  portalSubtitle,
  roleLabel,
  userName,
  profileHref,
  onLogout,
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
        portalSubtitle={portalSubtitle}
        profileHref={profileHref}
        onLogout={onLogout}
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          title={topbarTitle}
          facilityBreadcrumb={facilityBreadcrumb}
          onOpenMobileMenu={() => setMobileOpen(true)}
          onNotificationClick={onNotificationClick}
          notificationCount={notificationCount}
          rightSlot={topbarRightSlot}
        />
        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
