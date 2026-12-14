"use client";

import * as React from "react";
import Link from "next/link";
import { HeartPulse, X } from "lucide-react";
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
}

/**
 * Responsive navigation sidebar with desktop fixed rail and mobile drawer support.
 */
export function Sidebar({
  items,
  activeId,
  roleLabel = "Phase 0 Foundation",
  userName = "Architecture Preview",
  mobileOpen,
  onMobileClose,
}: SidebarProps) {
  React.useEffect(() => {
    if (!mobileOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onMobileClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [mobileOpen, onMobileClose]);

  const navContent = (
    <div className="flex h-full flex-col bg-navy text-white">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
        <Link href="/" className="flex items-center gap-2.5 focus-visible:outline-white">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal text-white shadow-xs">
            <HeartPulse className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <span className="block text-base font-bold tracking-tight">SwasthSetu</span>
            <span className="block text-[11px] font-medium text-slate-300">
              Rural Screening &amp; Care
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={onMobileClose}
          aria-label="Close navigation menu"
          className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white lg:hidden cursor-pointer"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <nav aria-label="Primary navigation" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {items.map((item) => {
          const isActive = item.id === activeId;

          if (item.disabled) {
            return (
              <div
                key={item.id}
                aria-disabled="true"
                title={item.disabledReason ?? "Planned in a later phase"}
                className="flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm text-slate-400/80 cursor-not-allowed select-none"
              >
                <span className="flex items-center gap-3 truncate">
                  <span className="shrink-0 opacity-60" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge ? (
                  <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-slate-300">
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
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "bg-teal text-white shadow-xs"
                  : "text-slate-200 hover:bg-white/10 hover:text-white"
              )}
            >
              <span className="flex items-center gap-3 truncate">
                <span className="shrink-0" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge ? (
                <Badge variant="neutral" className="border-white/20 bg-white/15 text-white">
                  {item.badge}
                </Badge>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/10 px-4 py-3.5">
        <p className="text-xs font-semibold text-white truncate">{userName}</p>
        <p className="text-[11px] text-slate-300 truncate">{roleLabel}</p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop fixed sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{navContent}</aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-40 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
            onClick={onMobileClose}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] shadow-xl">{navContent}</aside>
        </div>
      ) : null}
    </>
  );
}
