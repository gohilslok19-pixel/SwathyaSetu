"use client";

import * as React from "react";
import Link from "next/link";
import { Search, X } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { getPortalService } from "@/services";
import type { UserRole } from "@/types/domain";
import type { GlobalSearchResultItem } from "@/types/portal";

export interface GlobalSearchBoxProps {
  role: UserRole;
}

/**
 * Role-scoped global search input in the authenticated header.
 * Doctors search patients, referrals, and villages; Supervisors search only villages, ASHA staff, and response tasks.
 */
export function GlobalSearchBox({ role }: GlobalSearchBoxProps) {
  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<GlobalSearchResultItem[]>([]);
  const [open, setOpen] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEscape);
    };
  }, []);

  React.useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const items = await getPortalService().globalSearch(role, trimmed);
        if (!cancelled) {
          setResults(items);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }, 120);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, role]);

  return (
    <div ref={containerRef} className="relative hidden md:block w-64 lg:w-72">
      <div className="relative flex items-center">
        <Search
          className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-ink-muted"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder={
            role === "DOCTOR"
              ? "Search patients, villages, referrals..."
              : "Search villages, ASHA workers, tasks..."
          }
          aria-label="Role-scoped global search"
          className="h-9 w-full rounded-lg border border-border-subtle bg-canvas pl-8 pr-7 text-xs text-ink placeholder:text-ink-muted focus:border-teal focus:outline-none"
        />
        {query ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setQuery("");
              setResults([]);
            }}
            className="absolute right-2 text-ink-muted hover:text-ink"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>

      {open && query.trim().length > 0 ? (
        <div
          role="listbox"
          aria-label="Search results"
          className="absolute right-0 top-11 z-50 w-80 rounded-xl border border-border-subtle bg-surface p-2 shadow-xl"
        >
          {loading ? (
            <p className="px-3 py-2 text-xs text-ink-muted">Searching {role.toLowerCase()} scope...</p>
          ) : results.length === 0 ? (
            <p className="px-3 py-2 text-xs text-ink-secondary">
              No matching {role === "DOCTOR" ? "clinical records" : "operational records"} found.
            </p>
          ) : (
            <div className="max-h-72 overflow-y-auto divide-y divide-border-subtle">
              {results.map((item) => (
                <Link
                  key={`${item.kind}-${item.id}`}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="flex items-start justify-between gap-2 rounded-lg px-3 py-2 hover:bg-surface-muted transition-colors"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-ink">{item.title}</p>
                    <p className="truncate text-[11px] text-ink-secondary">{item.subtitle}</p>
                  </div>
                  <Badge variant="neutral" className="shrink-0">
                    {item.badgeText ?? item.kind}
                  </Badge>
                </Link>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
