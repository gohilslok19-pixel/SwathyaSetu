"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, LogOut, ShieldCheck, UserCircle2 } from "lucide-react";
import { AppShell, type NavItem } from "@/components/layout";
import { Badge, useToast } from "@/components/ui";
import { GlobalSearchBox } from "./GlobalSearchBox";
import type { AuthUser, RoleNotificationItem } from "@/features/auth/types";
import { publicConfig } from "@/lib/env";
import { clearPortalClientCache } from "@/services";

export interface AuthenticatedShellProps {
  user: AuthUser;
  navItems: NavItem[];
  activeNavId: string;
  topbarTitle: string;
  notifications: RoleNotificationItem[];
  profileHref: string;
  notificationsHref: string;
  children: React.ReactNode;
}

/**
 * Role-authenticated application shell with profile dropdown, notification preview, and logout.
 */
export function AuthenticatedShell({
  user,
  navItems,
  activeNavId,
  topbarTitle,
  notifications,
  profileHref,
  notificationsHref,
  children,
}: AuthenticatedShellProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [notifOpen, setNotifOpen] = React.useState(false);
  const [isLoggingOut, setIsLoggingOut] = React.useState(false);
  const [liveNotifications, setLiveNotifications] =
    React.useState<RoleNotificationItem[]>(notifications);

  React.useEffect(() => {
    setLiveNotifications(notifications);
  }, [notifications]);

  React.useEffect(() => {
    if (publicConfig.dataMode !== "api") return;
    let active = true;
    const poll = async () => {
      try {
        const res = await fetch("/api/auth/notifications", {
          credentials: "include",
          cache: "no-store",
        });
        if (!res.ok) return;
        const json = (await res.json()) as {
          ok?: boolean;
          notifications?: RoleNotificationItem[];
        };
        if (active && json.ok && Array.isArray(json.notifications)) {
          setLiveNotifications(json.notifications);
        }
      } catch {
        // Ignore transient background poll errors
      }
    };
    const id = window.setInterval(() => {
      void poll();
    }, 10_000);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, []);

  const menuRef = React.useRef<HTMLDivElement>(null);
  const notifRef = React.useRef<HTMLDivElement>(null);

  const unreadCount = liveNotifications.filter((item) => !item.read).length;

  React.useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (menuRef.current && !menuRef.current.contains(target)) {
        setMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        setNotifOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      clearPortalClientCache();
      toast({
        title: "Signed out",
        description: "Your session has been cleared.",
        variant: "info",
      });
      router.push("/login");
      router.refresh();
    } catch {
      toast({
        title: "Sign out failed",
        description: "Could not clear session. Please try again.",
        variant: "critical",
      });
      setIsLoggingOut(false);
    }
  };

  const rightSlot = (
    <div className="flex items-center gap-2">
      <GlobalSearchBox role={user.role} />
      {/* Notification dropdown */}
      <div className="relative" ref={notifRef}>
        {notifOpen ? (
          <div
            role="region"
            aria-label="Recent notifications"
            className="absolute right-0 top-11 z-40 w-80 rounded-xl border border-border-subtle bg-surface p-3 shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-border-subtle pb-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                {user.role} Notifications
              </p>
              <Link
                href={notificationsHref}
                onClick={() => setNotifOpen(false)}
                className="text-xs font-medium text-teal hover:underline"
              >
                View all
              </Link>
            </div>
            <div className="mt-2 space-y-2">
              {liveNotifications.slice(0, 3).map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-border-subtle bg-canvas/70 p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-ink">{item.title}</p>
                    {!item.read ? <Badge variant="info">New</Badge> : null}
                  </div>
                  <p className="mt-1 text-ink-secondary">{item.description}</p>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      {/* Profile dropdown */}
      <div className="relative" ref={menuRef}>
        <button
          type="button"
          onClick={() => {
            setMenuOpen((prev) => !prev);
            setNotifOpen(false);
          }}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-border-subtle bg-surface px-2.5 text-sm font-medium text-ink hover:bg-surface-muted cursor-pointer"
        >
          <UserCircle2 className="h-4 w-4 text-navy" aria-hidden="true" />
          <span className="hidden max-w-32 truncate sm:inline">{user.fullName}</span>
          <Badge
            variant={user.role === "DOCTOR" ? "teal" : "navy"}
            className="hidden md:inline-flex"
          >
            {user.role}
          </Badge>
          <ChevronDown className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
        </button>

        {menuOpen ? (
          <div
            role="menu"
            className="absolute right-0 top-11 z-40 w-64 rounded-xl border border-border-subtle bg-surface p-2 shadow-xl"
          >
            <div className="border-b border-border-subtle px-3 py-2">
              <p className="text-sm font-semibold text-ink truncate">{user.fullName}</p>
              <p className="text-xs text-ink-secondary truncate">{user.title}</p>
              <p className="mt-1 text-[11px] text-ink-muted truncate">{user.facilityName}</p>
              {user.isDemoUser ? (
                <Badge
                  variant="warning"
                  icon={<ShieldCheck className="h-3 w-3" />}
                  className="mt-2"
                >
                  Dev Demo Account
                </Badge>
              ) : null}
            </div>
            <div className="py-1">
              <Link
                href={profileHref}
                role="menuitem"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink hover:bg-surface-muted"
              >
                <UserCircle2 className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
                <span>Profile &amp; Permissions</span>
              </Link>
              <button
                type="button"
                role="menuitem"
                disabled={isLoggingOut}
                onClick={handleLogout}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-risk-critical-text hover:bg-risk-critical-bg/60 disabled:opacity-50 cursor-pointer"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>{isLoggingOut ? "Signing out..." : "Logout"}</span>
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );

  return (
    <AppShell
      navItems={navItems}
      activeNavId={activeNavId}
      topbarTitle={topbarTitle}
      roleLabel={`${user.title} (${user.role})`}
      userName={user.fullName}
      notificationCount={unreadCount}
      onNotificationClick={() => {
        setNotifOpen((prev) => !prev);
        setMenuOpen(false);
      }}
      topbarRightSlot={rightSlot}
    >
      {children}
    </AppShell>
  );
}
