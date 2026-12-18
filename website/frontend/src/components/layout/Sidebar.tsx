"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronLeft, HeartPulse, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";

export interface NavItem {
  id: string;
  label: string;
  href: string;
  icon: React.ReactNode;
  badge?: string;
  disabled?: boolean;
  disabledReason?: string;
}

export interface SidebarProps {
  items: NavItem[];
  activeId: string;
  roleLabel?: string;
  userName?: string;
  mobileOpen: boolean;
  onMobileClose: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

/**
 * Dynamic responsive navigation sidebar with smooth expand/collapse transitions,
 * frosted glass item highlights, and an animated water-drop glass toggle control.
 */
export function Sidebar({
  items,
  activeId,
  roleLabel = "Phase 0 Foundation",
  userName = "Architecture Preview",
  mobileOpen,
  onMobileClose,
  collapsed = false,
  onToggleCollapse,
}: SidebarProps) {
  const [dropPulse, setDropPulse] = React.useState(0);

  React.useEffect(() => {
    if (!mobileOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onMobileClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [mobileOpen, onMobileClose]);

  const handleGlassToggle = () => {
    setDropPulse((n) => n + 1);
    onToggleCollapse?.();
  };

  const renderNavContent = (isDesktopRail: boolean) => {
    const isCompact = isDesktopRail && collapsed;

    return (
      <div className="relative flex h-full flex-col overflow-hidden bg-gradient-to-b from-[#0f2942] via-[#102d4a] to-[#0a1f33] text-white">
        {/* Subtle ambient glass light behind navigation items */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -left-10 h-44 w-44 rounded-full bg-teal-400/15 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-12 right-0 h-36 w-36 rounded-full bg-cyan-400/10 blur-2xl"
        />

        {/* Brand header */}
        <div
          className={cn(
            "relative z-10 flex items-center border-b border-white/10 py-4 transition-all duration-300",
            isCompact ? "justify-center px-3" : "justify-between px-5"
          )}
        >
          <Link
            href="/"
            title="SwasthSetu Home"
            className="flex items-center gap-2.5 overflow-hidden focus-visible:outline-white"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-400 to-teal-700 text-white shadow-[0_4px_14px_rgba(13,148,136,0.45),inset_0_1px_1px_rgba(255,255,255,0.4)]">
              <HeartPulse className="h-5 w-5" aria-hidden="true" />
            </div>
            <div
              className={cn(
                "origin-left transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
                isCompact ? "w-0 scale-95 opacity-0" : "w-auto scale-100 opacity-100"
              )}
            >
              <span className="block whitespace-nowrap text-base font-bold tracking-tight">
                SwasthSetu
              </span>
              <span className="block whitespace-nowrap text-[11px] font-medium text-slate-300">
                Rural Screening &amp; Care
              </span>
            </div>
          </Link>

          {!isDesktopRail ? (
            <button
              type="button"
              onClick={onMobileClose}
              aria-label="Close navigation menu"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-white/10 text-slate-100 backdrop-blur-md transition-all hover:scale-105 hover:bg-white/20 cursor-pointer lg:hidden"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        {/* Navigation links */}
        <nav
          aria-label="Primary navigation"
          className={cn(
            "relative z-10 flex-1 space-y-1.5 overflow-y-auto overflow-x-hidden py-4 transition-all duration-300",
            isCompact ? "px-2.5" : "px-3"
          )}
        >
          {items.map((item) => {
            const isActive = item.id === activeId;

            if (item.disabled) {
              return (
                <div
                  key={item.id}
                  aria-disabled="true"
                  title={item.disabledReason ?? item.label}
                  className={cn(
                    "flex items-center rounded-2xl py-2.5 text-sm text-slate-400/80 cursor-not-allowed select-none transition-all duration-200",
                    isCompact ? "justify-center px-2" : "justify-between gap-2 px-3.5"
                  )}
                >
                  <span className="flex items-center gap-3 truncate">
                    <span className="shrink-0 opacity-60" aria-hidden="true">
                      {item.icon}
                    </span>
                    <span
                      className={cn(
                        "truncate transition-all duration-300",
                        isCompact ? "w-0 opacity-0" : "w-auto opacity-100"
                      )}
                    >
                      {item.label}
                    </span>
                  </span>
                  {item.badge && !isCompact ? (
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-slate-300">
                      {item.badge}
                    </span>
                  ) : null}
                </div>
              );
            }

            return (
              <Link
                key={item.id}
                href={item.href}
                onClick={onMobileClose}
                title={isCompact ? item.label : undefined}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "group relative flex items-center rounded-2xl py-2.5 text-sm font-medium transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
                  isCompact ? "justify-center px-2" : "justify-between gap-2 px-3.5",
                  isActive
                    ? "bg-gradient-to-r from-teal-400/30 via-teal-500/35 to-cyan-400/20 text-white backdrop-blur-md border border-white/30 shadow-[0_6px_20px_-4px_rgba(20,184,166,0.55),inset_0_1px_1px_rgba(255,255,255,0.45)]"
                    : "border border-transparent text-slate-200 hover:border-white/15 hover:bg-white/10 hover:backdrop-blur-xs hover:text-white"
                )}
              >
                <span className={cn("flex items-center truncate", isCompact ? "gap-0" : "gap-3")}>
                  <span
                    className={cn(
                      "shrink-0 transition-transform duration-300",
                      isActive ? "scale-110 text-teal-200" : "group-hover:scale-105"
                    )}
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                  <span
                    className={cn(
                      "truncate transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
                      isCompact ? "w-0 opacity-0" : "w-auto opacity-100"
                    )}
                  >
                    {item.label}
                  </span>
                </span>

                {item.badge && !isCompact ? (
                  <Badge variant="neutral" className="rounded-full border-white/25 bg-white/15 text-white">
                    {item.badge}
                  </Badge>
                ) : null}
              </Link>
            );
          })}
        </nav>

        {/* Footer identity badge */}
        <div
          className={cn(
            "relative z-10 border-t border-white/10 py-3.5 transition-all duration-300",
            isCompact ? "px-2 text-center" : "px-4"
          )}
        >
          {isCompact ? (
            <div
              title={`${userName} · ${roleLabel}`}
              className="mx-auto flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-white/10 text-xs font-bold text-teal-100 backdrop-blur-md"
            >
              {userName.slice(0, 2).toUpperCase()}
            </div>
          ) : (
            <>
              <p className="truncate text-xs font-semibold text-white">{userName}</p>
              <p className="truncate text-[11px] text-slate-300">{roleLabel}</p>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop dynamic collapsible sidebar with rounded glass water-drop toggle */}
      <aside
        className={cn(
          "relative hidden shrink-0 transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:sticky lg:top-0 lg:block lg:h-screen",
          collapsed ? "w-[84px]" : "w-64"
        )}
      >
        {renderNavContent(true)}

        {onToggleCollapse ? (
          <div className="absolute -right-4 top-5 z-40">
            {/* Expanding concentric water-drop ripples triggered on click */}
            {dropPulse > 0 ? (
              <React.Fragment key={dropPulse}>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-full border-2 border-teal-300/75 bg-teal-300/20 animate-water-ripple"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-full border border-white/60 animate-water-ripple-delay"
                />
              </React.Fragment>
            ) : null}

            <button
              type="button"
              onClick={handleGlassToggle}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!collapsed}
              title={collapsed ? "Open sidebar" : "Collapse sidebar"}
              className={cn(
                "group relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-full cursor-pointer select-none",
                "border border-white/60 bg-gradient-to-br from-white/45 via-teal-400/35 to-cyan-500/40 backdrop-blur-md",
                "text-white shadow-[0_8px_22px_-3px_rgba(13,148,136,0.6),0_0_0_3px_rgba(20,184,166,0.18),inset_0_1.5px_2px_rgba(255,255,255,0.8)]",
                "transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
                "hover:scale-110 hover:border-white/85 hover:shadow-[0_10px_28px_-2px_rgba(13,148,136,0.8),0_0_0_5px_rgba(45,212,191,0.28),inset_0_2px_3px_rgba(255,255,255,0.9)]",
                "active:scale-95",
                dropPulse > 0 ? "animate-water-drop" : ""
              )}
            >
              {/* Glossy water-drop highlight glint */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1 left-1.5 h-2 w-3.5 rounded-full bg-white/60 blur-[0.5px]"
              />
              {dropPulse > 0 ? (
                <span
                  key={`sheen-${dropPulse}`}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 w-4 bg-gradient-to-r from-transparent via-white/75 to-transparent animate-water-sheen"
                />
              ) : null}

              <ChevronLeft
                className={cn(
                  "relative z-10 h-4 w-4 text-slate-900 drop-shadow-[0_1px_1px_rgba(255,255,255,0.85)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
                  collapsed ? "rotate-180" : "rotate-0"
                )}
                aria-hidden="true"
              />
            </button>
          </div>
        ) : null}
      </aside>

      {/* Mobile animated slide-over drawer */}
      <div
        className={cn(
          "fixed inset-0 z-40 flex transition-opacity duration-300 ease-out lg:hidden",
          mobileOpen ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"
        )}
        role="dialog"
        aria-modal="true"
        aria-hidden={!mobileOpen}
      >
        <div
          className={cn(
            "fixed inset-0 bg-slate-900/55 backdrop-blur-[2px] transition-opacity duration-300",
            mobileOpen ? "opacity-100" : "opacity-0"
          )}
          onClick={onMobileClose}
          aria-hidden="true"
        />
        <aside
          className={cn(
            "relative z-10 w-72 max-w-[85vw] shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
            mobileOpen ? "translate-x-0" : "-translate-x-full"
          )}
        >
          {renderNavContent(false)}
        </aside>
      </div>
    </>
  );
}
