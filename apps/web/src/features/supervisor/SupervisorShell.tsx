"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { AuthenticatedShell } from "@/components/layout";
import type { AuthUser, RoleNotificationItem } from "@/features/auth/types";
import { SUPERVISOR_NAV_ITEMS } from "./navigation";

export interface SupervisorShellProps {
  user: AuthUser;
  notifications: RoleNotificationItem[];
  children: React.ReactNode;
}

function getActiveSupervisorNavId(pathname: string): string {
  if (pathname.startsWith("/supervisor/notifications")) return "supervisor-notifications";
  if (pathname.startsWith("/supervisor/profile")) return "supervisor-profile";
  return "supervisor-overview";
}

/**
 * Dedicated navigation and header shell for Block / ANM Supervisor users.
 */
export function SupervisorShell({ user, notifications, children }: SupervisorShellProps) {
  const pathname = usePathname();
  const activeNavId = getActiveSupervisorNavId(pathname);

  return (
    <AuthenticatedShell
      user={user}
      navItems={SUPERVISOR_NAV_ITEMS}
      activeNavId={activeNavId}
      topbarTitle="Block / ANM Supervisor Operations Portal"
      notifications={notifications}
      profileHref="/supervisor/profile"
      notificationsHref="/supervisor/notifications"
    >
      {children}
    </AuthenticatedShell>
  );
}
