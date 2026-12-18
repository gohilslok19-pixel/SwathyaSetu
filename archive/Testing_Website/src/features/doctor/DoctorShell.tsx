"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { AuthenticatedShell } from "@/components/layout";
import type { AuthUser, RoleNotificationItem } from "@/features/auth/types";
import { DOCTOR_NAV_ITEMS } from "./navigation";

export interface DoctorShellProps {
  user: AuthUser;
  notifications: RoleNotificationItem[];
  children: React.ReactNode;
}

function getActiveDoctorNavId(pathname: string): string {
  if (pathname.startsWith("/doctor/triage")) return "doctor-triage";
  if (pathname.startsWith("/doctor/patients")) return "doctor-patients";
  if (pathname.startsWith("/doctor/referrals")) return "doctor-referrals";
  if (pathname.startsWith("/doctor/advice")) return "doctor-advice";
  if (pathname.startsWith("/doctor/outbreak-insights")) return "doctor-outbreak";
  if (pathname.startsWith("/doctor/watchlist")) return "doctor-watchlist";
  if (pathname.startsWith("/doctor/reports")) return "doctor-reports";
  if (pathname.startsWith("/doctor/notifications")) return "doctor-notifications";
  if (pathname.startsWith("/doctor/profile")) return "doctor-profile";
  return "doctor-overview";
}

/**
 * Dedicated navigation and header shell for PHC Doctor / Medical Officer users.
 */
export function DoctorShell({ user, notifications, children }: DoctorShellProps) {
  const pathname = usePathname();
  const activeNavId = getActiveDoctorNavId(pathname);

  return (
    <AuthenticatedShell
      user={user}
      navItems={DOCTOR_NAV_ITEMS}
      activeNavId={activeNavId}
      topbarTitle="PHC Doctor Clinical Portal"
      facilityBreadcrumb={user.facilityName}
      portalSubtitle="Doctor Clinical Portal"
      notifications={notifications}
      profileHref="/doctor/profile"
      notificationsHref="/doctor/notifications"
    >
      {children}
    </AuthenticatedShell>
  );
}
