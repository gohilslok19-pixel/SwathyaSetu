"use client";

import * as React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, EmptyState, Select } from "@/components/ui";
import type { PortalVisitRecord, PortalVitalReading } from "@/types/portal";

type ChartableVitalType =
  | "BP_SYSTOLIC"
  | "BP_DIASTOLIC"
  | "TEMPERATURE"
  | "SPO2"
  | "RESPIRATORY_RATE"
  | "BLOOD_SUGAR";

const VITAL_META: Record<ChartableVitalType, { label: string; unit: string; color: string }> = {
  BP_SYSTOLIC: { label: "Systolic BP", unit: "mmHg", color: "#0f766e" },
  BP_DIASTOLIC: { label: "Diastolic BP", unit: "mmHg", color: "#1e3a5f" },
  TEMPERATURE: { label: "Temperature", unit: "°C", color: "#b45309" },
  SPO2: { label: "SpO2", unit: "%", color: "#0369a1" },
  RESPIRATORY_RATE: { label: "Respiratory Rate", unit: "/min", color: "#7c2d12" },
  BLOOD_SUGAR: { label: "Blood Glucose", unit: "mg/dL", color: "#6d28d9" },
};

export interface VitalsTrendChartProps {
  visits: PortalVisitRecord[];
}

interface DataPoint {
  label: string;
  value: number;
  unit: string;
  isRepeat: boolean;
}

/**
 * Pure-SVG responsive vital trend chart across chronological patient visits.
 */
export function VitalsTrendChart({ visits }: VitalsTrendChartProps) {
  const availableTypes = React.useMemo(() => {
    const found = new Set<ChartableVitalType>();
    for (const visit of visits) {
      for (const vital of visit.vitals) {
        if (vital.type in VITAL_META) {
          found.add(vital.type as ChartableVitalType);
        }
      }
    }
    return Array.from(found);
  }, [visits]);

  const [selectedType, setSelectedType] = React.useState<ChartableVitalType>(
    availableTypes[0] ?? "BP_SYSTOLIC"
  );

  React.useEffect(() => {
    const first = availableTypes[0];
    if (first && !availableTypes.includes(selectedType)) {
      setSelectedType(first);
    }
  }, [availableTypes, selectedType]);

  const points: DataPoint[] = React.useMemo(() => {
    const chronological = [...visits].sort(
      (a, b) => new Date(a.recordedAtUtc).getTime() - new Date(b.recordedAtUtc).getTime()
    );
    const items: DataPoint[] = [];
    for (const visit of chronological) {
      const readings = visit.vitals.filter(
        (v: PortalVitalReading) => v.type === selectedType
      );
      for (const r of readings) {
        const d = new Date(r.measuredAtUtc);
        const dateStr = d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
        items.push({
          label: r.isRepeat ? `${dateStr} (Repeat)` : dateStr,
          value: r.value,
          unit: r.unit,
          isRepeat: r.isRepeat,
        });
      }
    }
    return items;
  }, [visits, selectedType]);

  if (availableTypes.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Vital Measurements Trend</CardTitle>
          <CardDescription>Historical chart across recorded screening visits</CardDescription>
        </CardHeader>
        <CardContent>
          <EmptyState
            title="No numeric vitals available"
            description="Vital trend plots appear when systolic/diastolic BP, temperature, SpO2, respiratory rate, or glucose readings are recorded."
          />
        </CardContent>
      </Card>
    );
  }

  const meta = VITAL_META[selectedType];
  const width = 560;
  const height = 180;
  const padX = 44;
  const padY = 24;

  const values = points.map((p) => p.value);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const range = maxVal - minVal || 10;
  const chartMin = Math.floor(minVal - range * 0.2);
  const chartMax = Math.ceil(maxVal + range * 0.2);
  const denom = chartMax - chartMin || 1;

  const coords = points.map((pt, idx) => {
    const x =
      points.length === 1
        ? width / 2
        : padX + (idx / (points.length - 1)) * (width - padX * 2);
    const y = padY + ((chartMax - pt.value) / denom) * (height - padY * 2);
    return { ...pt, x, y };
  });

  const polylinePoints = coords.map((c) => `${c.x},${c.y}`).join(" ");

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Vital Measurements Trend</CardTitle>
          <CardDescription>
            Showing {meta.label} ({meta.unit}) across {points.length} reading
            {points.length === 1 ? "" : "s"}
          </CardDescription>
        </div>
        <div className="w-full sm:w-56">
          <Select
            label="Vital parameter"
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value as ChartableVitalType)}
            options={availableTypes.map((t) => ({
              value: t,
              label: `${VITAL_META[t].label} (${VITAL_META[t].unit})`,
            }))}
          />
        </div>
      </CardHeader>
      <CardContent>
        {points.length === 0 ? (
          <EmptyState
            title={`No ${meta.label} readings recorded`}
            description="Select another recorded parameter above."
          />
        ) : (
          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              role="img"
              aria-label={`${meta.label} trend chart`}
              className="w-full min-w-[360px] h-48"
            >
              {/* Horizontal grid lines */}
              {[0, 0.5, 1].map((frac) => {
                const y = padY + frac * (height - padY * 2);
                const val = Math.round(chartMax - frac * denom);
                return (
                  <g key={frac}>
                    <line
                      x1={padX}
                      y1={y}
                      x2={width - padX}
                      y2={y}
                      stroke="#e2e8f0"
                      strokeDasharray="4 4"
                    />
                    <text
                      x={padX - 8}
                      y={y + 4}
                      textAnchor="end"
                      fontSize="10"
                      fill="#64748b"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {coords.length > 1 ? (
                <polyline
                  fill="none"
                  stroke={meta.color}
                  strokeWidth="2.5"
                  points={polylinePoints}
                />
              ) : null}

              {coords.map((c, idx) => (
                <g key={`${c.label}-${idx}`}>
                  <circle
                    cx={c.x}
                    cy={c.y}
                    r={c.isRepeat ? 5.5 : 4.5}
                    fill={c.isRepeat ? "#ffffff" : meta.color}
                    stroke={meta.color}
                    strokeWidth="2.5"
                  />
                  <text
                    x={c.x}
                    y={c.y - 10}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="600"
                    fill="#0f172a"
                  >
                    {c.value}
                  </text>
                  <text
                    x={c.x}
                    y={height - 6}
                    textAnchor="middle"
                    fontSize="10"
                    fill="#475569"
                  >
                    {c.label}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
