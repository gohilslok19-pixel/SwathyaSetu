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
  if (pathname.startsWith("/supervisor/villages")) return "supervisor-villages";
  if (pathname.startsWith("/supervisor/asha-workers")) return "supervisor-asha";
  if (pathname.startsWith("/supervisor/assignments")) return "supervisor-assignments";
  if (pathname.startsWith("/supervisor/outbreak-response")) return "supervisor-outbreak";
  if (pathname.startsWith("/supervisor/coverage")) return "supervisor-coverage";
  if (pathname.startsWith("/supervisor/reports")) return "supervisor-reports";
  if (pathname.startsWith("/supervisor/users")) return "supervisor-users";
  if (pathname.startsWith("/supervisor/advisories")) return "supervisor-advisories";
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
      facilityBreadcrumb={user.facilityName}
      portalSubtitle="Supervisor Operations"
      notifications={notifications}
      profileHref="/supervisor/profile"
      notificationsHref="/supervisor/notifications"
    >
      {children}
    </AuthenticatedShell>
  );
}
