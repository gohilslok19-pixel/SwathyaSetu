"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2, MapPin, Target } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, useToast } from "@/components/ui";
import type { VillageOperationalRecord } from "@/types/domain";

export interface CoverageTargetsViewProps {
  villages: VillageOperationalRecord[];
}

export function CoverageTargetsView({ villages }: CoverageTargetsViewProps) {
  const { toast } = useToast();
  const [monthlyGoalPct, setMonthlyGoalPct] = React.useState(85);

  const avgCoverage = Math.round(
    villages.reduce((acc, v) => acc + v.coveragePct, 0) / Math.max(villages.length, 1)
  );
  const meetingGoal = villages.filter((v) => v.coveragePct >= monthlyGoalPct).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-ink">
            Block Screening Coverage &amp; Targets
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Monitor monthly household screening goals and ANC / child immunization milestones
            across villages.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-ink-muted">Target Threshold:</span>
          {[80, 85, 90].map((goal) => (
            <button
              key={goal}
              type="button"
              onClick={() => {
                setMonthlyGoalPct(goal);
                toast({
                  title: `Block coverage benchmark set to ${goal}%`,
                  description: "Updated village goal comparison columns.",
                  variant: "info",
                });
              }}
              className={`rounded-xl px-3 py-1.5 font-mono text-xs font-bold transition ${
                monthlyGoalPct === goal
                  ? "bg-teal text-white"
                  : "border border-border-subtle bg-surface text-ink"
              }`}
            >
              {goal}%
            </button>
          ))}
        </div>
      </div>

      {/* Block Benchmark Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-sm">
          <p className="text-xs font-semibold text-ink-muted">Block Mean Coverage</p>
          <p className="mt-2 font-display text-3xl font-extrabold text-ink">{avgCoverage}%</p>
          <p className="mt-1 text-xs text-teal">Target benchmark: {monthlyGoalPct}%</p>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-sm">
          <p className="text-xs font-semibold text-ink-muted">Villages Meeting Benchmark</p>
          <p className="mt-2 font-display text-3xl font-extrabold text-ink">
            {meetingGoal} / {villages.length}
          </p>
          <p className="mt-1 text-xs text-ink-muted">Villages at or above {monthlyGoalPct}%</p>
        </div>

        <div className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-sm">
          <p className="text-xs font-semibold text-ink-muted">Total Screened Households</p>
          <p className="mt-2 font-display text-3xl font-extrabold text-ink">
            {villages.reduce((sum, v) => sum + v.screenedHouseholds, 0).toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Out of {villages.reduce((sum, v) => sum + v.totalHouseholds, 0).toLocaleString()}{" "}
            registered
          </p>
        </div>
      </div>

      {/* Village Progress Tracker */}
      <Card>
        <CardHeader>
          <CardTitle>Village Target Attainment</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {villages.map((v) => {
              const onTrack = v.coveragePct >= monthlyGoalPct;
              return (
                <div
                  key={v.id}
                  className="rounded-xl border border-border-subtle bg-canvas p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-teal" />
                      <span className="font-display text-base font-bold text-ink">{v.name}</span>
                      <span className="text-xs text-ink-muted">({v.phcName})</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge variant={onTrack ? "success" : "warning"}>
                        {onTrack ? (
                          <span className="inline-flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3" />
                            On Track
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1">
                            <Target className="h-3 w-3" />
                            Needs Support (-{monthlyGoalPct - v.coveragePct}%)
                          </span>
                        )}
                      </Badge>
                      <Link
                        href={`/supervisor/villages/${v.id}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-teal hover:underline"
                      >
                        Inspect
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>

                  <div className="mt-3">
                    <div className="mb-1 flex justify-between text-xs text-ink-muted">
                      <span>
                        {v.screenedHouseholds} / {v.totalHouseholds} households • Weekly:{" "}
                        {v.screeningsThisWeek}/{v.weeklyTarget}
                      </span>
                      <span className="font-mono font-bold text-ink">{v.coveragePct}%</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface">
                      <div
                        className={`h-full rounded-full ${
                          onTrack ? "bg-teal" : "bg-risk-warning-text"
                        }`}
                        style={{ width: `${v.coveragePct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-5 flex justify-end">
            <Button
              variant="outline"
              onClick={() =>
                toast({
                  title: "Coverage gap outreach list prepared",
                  description: "Sub-centre teams notified for below-threshold villages.",
                  variant: "success",
                })
              }
            >
              Generate Support Outreach Plan
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
