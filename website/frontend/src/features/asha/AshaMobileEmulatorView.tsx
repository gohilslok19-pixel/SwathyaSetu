"use client";

import * as React from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  CloudOff,
  ExternalLink,
  HeartPulse,
  RefreshCw,
  Send,
  Smartphone,
  UserPlus,
  Wifi,
  WifiOff,
} from "lucide-react";
import { AlertBanner, Badge, Button, ScreeningRiskBadge } from "@/components/ui";
import type { ScreeningRiskLevel } from "@/types/domain";

interface BackendMember {
  id: string;
  householdId: string;
  villageId: string;
  fullName: string;
  approxAgeYears: number | null;
  gender: string;
}

interface PriorityAlertItem {
  id: string;
  patient_id?: string;
  screening_risk_level?: string;
  alert_reasons?: string[];
  created_at?: string;
}

interface RuleEvaluationPreview {
  riskLevel: ScreeningRiskLevel;
  legacyRiskLevel: "CRITICAL" | "WARNING" | "NORMAL";
  riskLabel: string;
  primaryReason: string;
  requiredNextAction: string;
  evidence: {
    ageGroup: string;
    ageGroupDisplayName: string;
    ruleVersion: string;
    ruleIds: string[];
  };
  reasons: Array<{
    ruleId: string;
    ruleName: string;
    reasonText: string;
    parameter: string;
    recordedValueText: string;
    unit?: string | null;
  }>;
}

interface QueuedSyncEntry {
  localId: string;
  createdAtUtc: string;
  patientName: string;
  screeningRiskLevel: ScreeningRiskLevel;
  summary: string;
  status: "PENDING_SYNC" | "SYNCED";
  items: Array<{
    clientEventUuid: string;
    entityType: "HOUSEHOLD" | "HOUSEHOLD_MEMBER" | "HEALTH_VISIT";
    payload: Record<string, unknown>;
  }>;
}

const VILLAGE_ID = "00000000-0000-4000-9000-000000000020";
const RULE_SET_ID = "00000000-0000-4000-9000-000000000400";
const QUEUE_STORAGE_KEY = "swasthsetu_asha_localhost_queue_v1";

const SYMPTOM_OPTIONS = [
  { code: "CHEST_PAIN", label: "Chest Pain" },
  { code: "SEVERE_HEADACHE", label: "Severe Headache" },
  { code: "BLURRED_VISION", label: "Blurred Vision" },
  { code: "BREATHING_DIFFICULTY", label: "Breathing Difficulty" },
  { code: "CONVULSIONS", label: "Convulsions" },
  { code: "FAINTING", label: "Fainting / Collapse" },
  { code: "REDUCED_FETAL_MOVEMENT", label: "Reduced Fetal Movement" },
  { code: "POOR_FEEDING", label: "Poor Feeding" },
  { code: "FEVER", label: "Fever" },
] as const;

function makeUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function AshaMobileEmulatorView() {
  const [isOnline, setIsOnline] = React.useState(true);
  const [activeTab, setActiveTab] = React.useState<"SCREEN" | "QUEUE">("SCREEN");
  const [loadingBootstrap, setLoadingBootstrap] = React.useState(true);
  const [doctorUrl, setDoctorUrl] = React.useState("http://localhost:3000/doctor");
  const [bootstrapError, setBootstrapError] = React.useState<string | null>(null);
  const [members, setMembers] = React.useState<BackendMember[]>([]);
  const [priorityAlerts, setPriorityAlerts] = React.useState<PriorityAlertItem[]>([]);
  const [queue, setQueue] = React.useState<QueuedSyncEntry[]>([]);

  // Patient selection or inline registration
  const [patientMode, setPatientMode] = React.useState<"NEW" | "EXISTING">("NEW");
  const [selectedPatientId, setSelectedPatientId] = React.useState("");
  const [newHeadName, setNewHeadName] = React.useState("Ramesh Patil");
  const [newHouseholdLabel, setNewHouseholdLabel] = React.useState("HH-DEV-108");
  const [newPatientName, setNewPatientName] = React.useState("Meera Patil (Synthetic)");
  const [newAgeYears, setNewAgeYears] = React.useState("27");
  const [newGender, setNewGender] = React.useState<"FEMALE" | "MALE">("FEMALE");
  const [isPregnant, setIsPregnant] = React.useState(true);

  // Vitals & context inputs
  const [bpSys, setBpSys] = React.useState("174");
  const [bpDia, setBpDia] = React.useState("112");
  const [tempF, setTempF] = React.useState("99.1");
  const [spo2, setSpo2] = React.useState("96");
  const [respRate, setRespRate] = React.useState("22");
  const [bloodSugar, setBloodSugar] = React.useState("");
  const [recentActivity, setRecentActivity] = React.useState("RESTING");
  const [recentHeatExposure, setRecentHeatExposure] = React.useState("NONE");
  const [restingBefore, setRestingBefore] = React.useState(true);
  const [selectedSymptoms, setSelectedSymptoms] = React.useState<string[]>([
    "SEVERE_HEADACHE",
    "BLURRED_VISION",
  ]);
  const [fieldNote, setFieldNote] = React.useState("");

  // Evaluation & submit state
  const [evaluating, setEvaluating] = React.useState(false);
  const [evalPreview, setEvalPreview] = React.useState<RuleEvaluationPreview | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [statusBanner, setStatusBanner] = React.useState<{
    variant: "success" | "warning" | "critical" | "info";
    title: string;
    description: string;
  } | null>(null);

  const loadBootstrap = React.useCallback(async () => {
    setLoadingBootstrap(true);
    setBootstrapError(null);
    try {
      const res = await fetch("/api/asha/sync", { cache: "no-store" });
      const json = (await res.json()) as {
        ok: boolean;
        data?: {
          members: BackendMember[];
          priorityAlerts: PriorityAlertItem[];
        };
        error?: { message: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error?.message ?? "Failed to connect to localhost backend.");
      }
      setMembers(json.data.members);
      setPriorityAlerts(json.data.priorityAlerts);
      if (json.data.members.length > 0 && !selectedPatientId) {
        setSelectedPatientId(json.data.members[0]!.id);
      }
    } catch (err) {
      setBootstrapError(err instanceof Error ? err.message : "Backend connection unavailable.");
    } finally {
      setLoadingBootstrap(false);
    }
  }, [selectedPatientId]);

  React.useEffect(() => {
    if (typeof window !== "undefined") {
      setDoctorUrl(`${window.location.protocol}//${window.location.hostname}:3000/doctor`);
    }
    void loadBootstrap();
    try {
      const saved = window.localStorage.getItem(QUEUE_STORAGE_KEY);
      if (saved) {
        setQueue(JSON.parse(saved) as QueuedSyncEntry[]);
      }
    } catch {
      // Ignore storage access failures
    }
  }, [loadBootstrap]);

  const persistQueue = (next: QueuedSyncEntry[]) => {
    setQueue(next);
    try {
      window.localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage write errors
    }
  };

  const buildRuleEvalVisitPayload = React.useCallback(
    (visitUuid: string) => {
      const nowIso = new Date().toISOString();
      const activeMember = members.find((m) => m.id === selectedPatientId);
      const ageNum =
        patientMode === "EXISTING"
          ? activeMember?.approxAgeYears ?? 28
          : Math.max(0, Math.min(130, Number.parseInt(newAgeYears || "28", 10) || 28));
      const sex =
        patientMode === "EXISTING"
          ? activeMember?.gender === "MALE"
            ? "MALE"
            : "FEMALE"
          : newGender;

      const measurements: Array<Record<string, unknown>> = [];
      const parsedSys = Number.parseFloat(bpSys);
      const parsedDia = Number.parseFloat(bpDia);
      const parsedTemp = Number.parseFloat(tempF);
      const parsedSpo2 = Number.parseFloat(spo2);
      const parsedRr = Number.parseFloat(respRate);
      const parsedSugar = Number.parseFloat(bloodSugar);

      if (Number.isFinite(parsedSys) && parsedSys > 0) {
        measurements.push({
          measurementType: "BP_SYSTOLIC",
          numericValue: parsedSys,
          unit: "mmHg",
          measuredAtUtc: nowIso,
          source: "DEVICE_MANUAL",
          isRepeatMeasurement: false,
        });
      }
      if (Number.isFinite(parsedDia) && parsedDia > 0) {
        measurements.push({
          measurementType: "BP_DIASTOLIC",
          numericValue: parsedDia,
          unit: "mmHg",
          measuredAtUtc: nowIso,
          source: "DEVICE_MANUAL",
          isRepeatMeasurement: false,
        });
      }
      if (Number.isFinite(parsedTemp) && parsedTemp > 0) {
        measurements.push({
          measurementType: "TEMPERATURE",
          numericValue: parsedTemp,
          unit: "degF",
          measuredAtUtc: nowIso,
          source: "DEVICE_MANUAL",
          isRepeatMeasurement: false,
        });
      }
      if (Number.isFinite(parsedSpo2) && parsedSpo2 > 0) {
        measurements.push({
          measurementType: "SPO2",
          numericValue: parsedSpo2,
          unit: "percent",
          measuredAtUtc: nowIso,
          source: "DEVICE_MANUAL",
          isRepeatMeasurement: false,
        });
      }
      if (Number.isFinite(parsedRr) && parsedRr > 0) {
        measurements.push({
          measurementType: "RESPIRATORY_RATE",
          numericValue: parsedRr,
          unit: "breaths/min",
          measuredAtUtc: nowIso,
          source: "DEVICE_MANUAL",
          isRepeatMeasurement: false,
        });
      }
      if (Number.isFinite(parsedSugar) && parsedSugar > 0) {
        measurements.push({
          measurementType: "BLOOD_SUGAR",
          numericValue: parsedSugar,
          unit: "mg/dL",
          measuredAtUtc: nowIso,
          source: "DEVICE_MANUAL",
          isRepeatMeasurement: false,
        });
      }

      return {
        nowIso,
        measurements,
        evalPayload: {
          visitClientEventUuid: visitUuid,
          patient: {
            approxAgeYears: ageNum,
            sex,
            pregnancyStatus: patientMode === "NEW" && isPregnant ? "PREGNANT" : "NONE",
          },
          recordedAtUtc: nowIso,
          originMode: isOnline ? "ONLINE" : "OFFLINE",
          measurements,
          symptoms: selectedSymptoms.map((code) => ({
            symptomCode: code,
            symptomLabel:
              SYMPTOM_OPTIONS.find((s) => s.code === code)?.label ?? code.replace(/_/g, " "),
          })),
          activityContext: {
            recent_activity: recentActivity,
            recent_heat_exposure: recentHeatExposure,
            minutes_since_activity: restingBefore ? 15 : 2,
            resting_before_measurement: restingBefore,
            symptoms_during_activity: selectedSymptoms.includes("FAINTING")
              ? ["CONFUSION_OR_COLLAPSE"]
              : [],
            measurement_quality: "GOOD",
            repeat_measurement_available: false,
            repeat_measurement_time: null,
          },
        },
      };
    },
    [
      bloodSugar,
      bpDia,
      bpSys,
      isOnline,
      isPregnant,
      members,
      newAgeYears,
      newGender,
      patientMode,
      recentActivity,
      recentHeatExposure,
      respRate,
      restingBefore,
      selectedPatientId,
      selectedSymptoms,
      spo2,
      tempF,
    ]
  );

  const evaluateUsingRuleEngine = React.useCallback(async () => {
    setEvaluating(true);
    try {
      const { evalPayload } = buildRuleEvalVisitPayload(makeUuid());
      const res = await fetch("/api/asha/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "evaluate", visit: evalPayload }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: RuleEvaluationPreview;
        error?: { message: string };
      };
      if (res.ok && json.ok && json.data) {
        setEvalPreview(json.data);
        return json.data;
      }
      return null;
    } catch {
      return null;
    } finally {
      setEvaluating(false);
    }
  }, [buildRuleEvalVisitPayload]);

  const applyPreset = (preset: "RED_MATERNAL" | "RED_CHILD_SPO2" | "GREEN_ROUTINE") => {
    setPatientMode("NEW");
    setStatusBanner(null);
    if (preset === "RED_MATERNAL") {
      setNewPatientName("Rekha Devi (Synthetic)");
      setNewHeadName("Mohan Yadav");
      setNewHouseholdLabel(`HH-DEV-${Math.floor(200 + Math.random() * 700)}`);
      setNewAgeYears("26");
      setNewGender("FEMALE");
      setIsPregnant(true);
      setBpSys("178");
      setBpDia("114");
      setTempF("99.0");
      setSpo2("96");
      setRespRate("22");
      setBloodSugar("");
      setRecentActivity("RESTING");
      setRecentHeatExposure("NONE");
      setRestingBefore(true);
      setSelectedSymptoms(["SEVERE_HEADACHE", "BLURRED_VISION"]);
    } else if (preset === "RED_CHILD_SPO2") {
      setNewPatientName("Vihaan Kumar (Synthetic)");
      setNewHeadName("Sandeep Kumar");
      setNewHouseholdLabel(`HH-DEV-${Math.floor(200 + Math.random() * 700)}`);
      setNewAgeYears("3");
      setNewGender("MALE");
      setIsPregnant(false);
      setBpSys("");
      setBpDia("");
      setTempF("102.6");
      setSpo2("87");
      setRespRate("48");
      setBloodSugar("");
      setRecentActivity("RESTING");
      setRecentHeatExposure("NONE");
      setRestingBefore(true);
      setSelectedSymptoms(["BREATHING_DIFFICULTY", "FEVER", "POOR_FEEDING"]);
    } else {
      setNewPatientName("Anjali Verma (Synthetic)");
      setNewHeadName("Raju Verma");
      setNewHouseholdLabel(`HH-DEV-${Math.floor(200 + Math.random() * 700)}`);
      setNewAgeYears("32");
      setNewGender("FEMALE");
      setIsPregnant(false);
      setBpSys("118");
      setBpDia("76");
      setTempF("98.4");
      setSpo2("98");
      setRespRate("16");
      setBloodSugar("102");
      setRecentActivity("RESTING");
      setRecentHeatExposure("NONE");
      setRestingBefore(true);
      setSelectedSymptoms([]);
    }
    setEvalPreview(null);
  };

  const toggleSymptom = (code: string) => {
    setSelectedSymptoms((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
    setEvalPreview(null);
  };

  const handleSubmitScreening = async () => {
    setSubmitting(true);
    setStatusBanner(null);

    try {
      const evaluated = evalPreview ?? (await evaluateUsingRuleEngine());
      const visitUuid = makeUuid();
      const { nowIso, measurements, evalPayload } = buildRuleEvalVisitPayload(visitUuid);

      const screeningLevel: ScreeningRiskLevel = evaluated?.riskLevel ?? "GREEN";
      const riskCategory =
        evaluated?.legacyRiskLevel ??
        (screeningLevel === "RED"
          ? "CRITICAL"
          : screeningLevel === "ORANGE" || screeningLevel === "AMBER"
            ? "WARNING"
            : "NORMAL");
      const reasons =
        evaluated && evaluated.reasons.length > 0
          ? evaluated.reasons.map((r) => ({
              reasonCode: r.ruleId,
              reasonText: r.reasonText,
              recordedValueText: r.recordedValueText,
              unit: r.unit ?? undefined,
            }))
          : riskCategory !== "NORMAL"
            ? [{ reasonCode: "CLINICAL_SCREEN", reasonText: evaluated?.primaryReason || "Rule-evaluated abnormal screening sign" }]
            : [];

      const items: QueuedSyncEntry["items"] = [];
      let patientUuid = selectedPatientId;
      let householdUuid = members.find((m) => m.id === selectedPatientId)?.householdId ?? "";
      let displayPatientName =
        members.find((m) => m.id === selectedPatientId)?.fullName ?? newPatientName.trim();

      if (patientMode === "NEW") {
        householdUuid = makeUuid();
        patientUuid = makeUuid();
        displayPatientName = newPatientName.trim() || "Synthetic Patient";
        items.push({
          clientEventUuid: householdUuid,
          entityType: "HOUSEHOLD",
          payload: {
            villageId: VILLAGE_ID,
            householdLabel: newHouseholdLabel.trim() || "HH-DEV-NEW",
            headOfHouseholdName: newHeadName.trim() || "Household Head",
            minimalAddress: "Main Ward, Devpur Demo Village",
          },
        });
        items.push({
          clientEventUuid: patientUuid,
          entityType: "HOUSEHOLD_MEMBER",
          payload: {
            householdId: householdUuid,
            villageId: VILLAGE_ID,
            fullName: displayPatientName,
            approxAgeYears: Math.max(0, Math.min(130, Number.parseInt(newAgeYears || "28", 10) || 28)),
            gender: newGender,
            categoryCodes: [
              isPregnant
                ? "PREGNANT"
                : Number.parseInt(newAgeYears || "28", 10) < 5
                  ? "CHILD_UNDER_5"
                  : Number.parseInt(newAgeYears || "28", 10) >= 60
                    ? "ELDERLY"
                    : "GENERAL",
            ],
          },
        });
      }

      items.push({
        clientEventUuid: visitUuid,
        entityType: "HEALTH_VISIT",
        payload: {
          patientId: patientUuid,
          householdId: householdUuid,
          villageId: VILLAGE_ID,
          primaryCategoryCode: isPregnant ? "PREGNANT" : "GENERAL",
          recordedAtUtc: nowIso,
          originMode: isOnline ? "ONLINE" : "OFFLINE",
          vitals: measurements,
          symptoms: evalPayload.symptoms,
          activityContext: evalPayload.activityContext,
          fieldNoteText: fieldNote.trim() || undefined,
          evaluation: {
            ruleSetId: RULE_SET_ID,
            ruleVersion: evaluated?.evidence?.ruleVersion ?? "placeholder-dev-v0",
            riskCategory,
            screeningRiskLevel: screeningLevel,
            ageGroup: evaluated?.evidence?.ageGroup,
            evaluationSource: "LOCAL_DEVICE",
            evaluatedAtUtc: nowIso,
            reasons,
          },
        },
      });

      const vitalsText = [
        bpSys && bpDia ? `BP ${bpSys}/${bpDia}` : null,
        tempF ? `Temp ${tempF}°F` : null,
        spo2 ? `SpO2 ${spo2}%` : null,
        respRate ? `RR ${respRate}/min` : null,
      ]
        .filter(Boolean)
        .join(" • ");

      if (!isOnline) {
        const queued: QueuedSyncEntry = {
          localId: visitUuid,
          createdAtUtc: nowIso,
          patientName: displayPatientName,
          screeningRiskLevel: screeningLevel,
          summary: vitalsText || "Saved offline",
          status: "PENDING_SYNC",
          items,
        };
        persistQueue([queued, ...queue]);
        setStatusBanner({
          variant: "warning",
          title: `Saved Offline (${screeningLevel})`,
          description:
            "Device is in Offline Mode. Record is held in local queue—turn Online and tap Sync Now to push to Doctor Dashboard.",
        });
        return;
      }

      const syncRes = await fetch("/api/asha/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "sync_batch",
          clientBatchUuid: makeUuid(),
          items,
        }),
      });
      const syncJson = (await syncRes.json()) as {
        ok: boolean;
        data?: { status: string; acceptedCount: number; rejectedCount: number; acks?: Array<{ errorMessageSafe?: string }> };
        error?: { message: string };
      };

      if (!syncRes.ok || !syncJson.ok || !syncJson.data || syncJson.data.rejectedCount > 0) {
        const errMsg =
          syncJson.data?.acks?.find((a) => a.errorMessageSafe)?.errorMessageSafe ??
          syncJson.error?.message ??
          "Sync rejected by backend.";
        throw new Error(errMsg);
      }

      const syncedEntry: QueuedSyncEntry = {
        localId: visitUuid,
        createdAtUtc: nowIso,
        patientName: displayPatientName,
        screeningRiskLevel: screeningLevel,
        summary: vitalsText || "Routine screening",
        status: "SYNCED",
        items,
      };
      persistQueue([syncedEntry, ...queue.slice(0, 19)]);
      setStatusBanner({
        variant: "success",
        title: `Live Synced to Doctor Portal (${screeningLevel})`,
        description: `${displayPatientName} (${vitalsText}) saved to PostgreSQL. Check the Doctor Overview or Triage Queue—it updates automatically within 5 seconds.`,
      });
      void loadBootstrap();
    } catch (err) {
      setStatusBanner({
        variant: "critical",
        title: "Sync Error",
        description: err instanceof Error ? err.message : "Could not submit screening visit.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSyncPendingOffline = async () => {
    const pending = queue.filter((q) => q.status === "PENDING_SYNC");
    if (pending.length === 0) return;
    if (!isOnline) {
      setStatusBanner({
        variant: "warning",
        title: "Offline Mode Active",
        description: "Turn network Online above to flush pending records to PostgreSQL.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const combinedItems = pending.slice().reverse().flatMap((entry) => entry.items);
      const res = await fetch("/api/asha/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "sync_batch",
          clientBatchUuid: makeUuid(),
          items: combinedItems,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: { acceptedCount: number; rejectedCount: number };
        error?: { message: string };
      };
      if (!res.ok || !json.ok || !json.data) {
        throw new Error(json.error?.message ?? "Pending batch upload failed.");
      }

      const next = queue.map((q) =>
        q.status === "PENDING_SYNC" ? { ...q, status: "SYNCED" as const } : q
      );
      persistQueue(next);
      setStatusBanner({
        variant: "success",
        title: `Flushed ${pending.length} Offline Record(s)`,
        description: "All pending offline cases are now live in PostgreSQL & visible on the Doctor Dashboard.",
      });
      void loadBootstrap();
    } catch (err) {
      setStatusBanner({
        variant: "critical",
        title: "Sync Failed",
        description: err instanceof Error ? err.message : "Failed to sync pending records.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const pendingCount = queue.filter((q) => q.status === "PENDING_SYNC").length;

  return (
    <div className="min-h-screen bg-slate-100 px-4 py-6 text-ink">
      {/* Laptop Dual-Window Instruction Header */}
      <div className="mx-auto mb-5 flex max-w-5xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal text-white">
            <Smartphone className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-bold text-ink">
                SwasthSetu ASHA Mobile Emulator (Localhost)
              </h1>
              <Badge variant="teal">Live Backend Connected</Badge>
            </div>
            <p className="text-xs text-ink-secondary">
              App on its own port • Website runs on{" "}
              <span className="font-semibold text-ink">{doctorUrl}</span> for side-by-side testing.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={doctorUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-navy px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy/90 transition-colors"
          >
            Open Doctor Portal (:3000)
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {/* Android Smartphone Frame */}
      <div className="mx-auto w-full max-w-[430px] overflow-hidden rounded-[34px] border-[8px] border-slate-900 bg-slate-50 shadow-2xl">
        {/* Phone Top Status Bar */}
        <div className="bg-emerald-700 px-4 pb-3.5 pt-4 text-white">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-emerald-100">
                ASHA-DEMO-01 • Devpur Demo Village
              </p>
              <h2 className="text-base font-bold leading-tight">Kavita Demo Worker</h2>
            </div>
            <button
              type="button"
              onClick={() => setIsOnline((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                isOnline
                  ? "bg-white/20 text-white hover:bg-white/30"
                  : "bg-amber-400 text-slate-950 hover:bg-amber-300"
              }`}
            >
              {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              {isOnline ? "Online" : "Offline"}
            </button>
          </div>

          {/* Tabs inside Phone */}
          <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-xl bg-emerald-900/40 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveTab("SCREEN")}
              className={`rounded-lg py-1.5 transition-colors ${
                activeTab === "SCREEN" ? "bg-white text-emerald-900" : "text-emerald-100"
              }`}
            >
              New Screening
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("QUEUE")}
              className={`rounded-lg py-1.5 transition-colors ${
                activeTab === "QUEUE" ? "bg-white text-emerald-900" : "text-emerald-100"
              }`}
            >
              Sync Queue {pendingCount > 0 ? `(${pendingCount})` : ""}
            </button>
          </div>
        </div>

        {/* Phone Body */}
        <div className="max-h-[76vh] space-y-3.5 overflow-y-auto p-3.5">
          {bootstrapError ? (
            <AlertBanner
              variant="critical"
              title="Backend Connection Error"
              description={bootstrapError}
              action={
                <Button size="sm" variant="secondary" onClick={() => void loadBootstrap()}>
                  <RefreshCw className="h-3.5 w-3.5" /> Retry
                </Button>
              }
            />
          ) : null}

          {statusBanner ? (
            <AlertBanner
              variant={statusBanner.variant}
              title={statusBanner.title}
              description={statusBanner.description}
            />
          ) : null}

          {activeTab === "SCREEN" ? (
            <>
              {/* Fast Demo Presets */}
              <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Quick Synthetic Case Presets
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => applyPreset("RED_MATERNAL")}
                    className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100"
                  >
                    Critical Maternal BP (RED)
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset("RED_CHILD_SPO2")}
                    className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100"
                  >
                    Child Low SpO2 (RED)
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPreset("GREEN_ROUTINE")}
                    className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                  >
                    Routine Normal (GREEN)
                  </button>
                </div>
              </div>

              {/* Patient Section */}
              <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <UserPlus className="h-3.5 w-3.5 text-emerald-700" /> Patient Profile
                  </span>
                  <div className="flex rounded-lg border border-slate-200 p-0.5 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setPatientMode("NEW")}
                      className={`rounded-md px-2 py-0.5 ${
                        patientMode === "NEW" ? "bg-emerald-700 text-white" : "text-slate-600"
                      }`}
                    >
                      New Family
                    </button>
                    <button
                      type="button"
                      onClick={() => setPatientMode("EXISTING")}
                      className={`rounded-md px-2 py-0.5 ${
                        patientMode === "EXISTING"
                          ? "bg-emerald-700 text-white"
                          : "text-slate-600"
                      }`}
                    >
                      Existing ({members.length})
                    </button>
                  </div>
                </div>

                {patientMode === "NEW" ? (
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="col-span-2">
                      <label className="text-[11px] font-medium text-slate-600">
                        Patient Full Name (Synthetic)
                      </label>
                      <input
                        value={newPatientName}
                        onChange={(e) => setNewPatientName(e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-slate-600">Head of House</label>
                      <input
                        value={newHeadName}
                        onChange={(e) => setNewHeadName(e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-slate-600">
                        Household Code
                      </label>
                      <input
                        value={newHouseholdLabel}
                        onChange={(e) => setNewHouseholdLabel(e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-slate-600">Age (Years)</label>
                      <input
                        type="number"
                        value={newAgeYears}
                        onChange={(e) => {
                          setNewAgeYears(e.target.value);
                          setEvalPreview(null);
                        }}
                        className="mt-0.5 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-slate-600">Gender</label>
                      <select
                        value={newGender}
                        onChange={(e) => {
                          setNewGender(e.target.value as "FEMALE" | "MALE");
                          setEvalPreview(null);
                        }}
                        className="mt-0.5 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                      >
                        <option value="FEMALE">Female</option>
                        <option value="MALE">Male</option>
                      </select>
                    </div>
                    <label className="col-span-2 flex items-center gap-2 pt-0.5 text-xs font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={isPregnant}
                        onChange={(e) => {
                          setIsPregnant(e.target.checked);
                          setEvalPreview(null);
                        }}
                      />
                      Pregnant / Postpartum Maternal Screening
                    </label>
                  </div>
                ) : (
                  <div>
                    <select
                      value={selectedPatientId}
                      onChange={(e) => {
                        setSelectedPatientId(e.target.value);
                        setEvalPreview(null);
                      }}
                      disabled={loadingBootstrap}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                    >
                      {members.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.fullName} ({m.approxAgeYears ?? "?"}y • {m.gender})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Vitals Card */}
              <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs space-y-2.5">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <HeartPulse className="h-3.5 w-3.5 text-emerald-700" /> Screening Vitals
                </span>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="text-[11px] font-medium text-slate-600">
                      Systolic BP (mmHg)
                    </label>
                    <input
                      type="number"
                      value={bpSys}
                      onChange={(e) => {
                        setBpSys(e.target.value);
                        setEvalPreview(null);
                      }}
                      placeholder="120"
                      className="mt-0.5 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-slate-600">
                      Diastolic BP (mmHg)
                    </label>
                    <input
                      type="number"
                      value={bpDia}
                      onChange={(e) => {
                        setBpDia(e.target.value);
                        setEvalPreview(null);
                      }}
                      placeholder="80"
                      className="mt-0.5 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-slate-600">Temp (°F)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={tempF}
                      onChange={(e) => {
                        setTempF(e.target.value);
                        setEvalPreview(null);
                      }}
                      className="mt-0.5 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-slate-600">SpO2 (%)</label>
                    <input
                      type="number"
                      value={spo2}
                      onChange={(e) => {
                        setSpo2(e.target.value);
                        setEvalPreview(null);
                      }}
                      className="mt-0.5 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-slate-600">
                      Resp Rate (/min)
                    </label>
                    <input
                      type="number"
                      value={respRate}
                      onChange={(e) => {
                        setRespRate(e.target.value);
                        setEvalPreview(null);
                      }}
                      className="mt-0.5 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-medium text-slate-600">
                      Blood Sugar (mg/dL)
                    </label>
                    <input
                      type="number"
                      value={bloodSugar}
                      onChange={(e) => {
                        setBloodSugar(e.target.value);
                        setEvalPreview(null);
                      }}
                      placeholder="Optional"
                      className="mt-0.5 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Activity & Danger Signs */}
              <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs space-y-2.5">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Activity className="h-3.5 w-3.5 text-emerald-700" /> Activity & Danger Signs
                </span>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <select
                    value={recentActivity}
                    onChange={(e) => {
                      setRecentActivity(e.target.value);
                      setEvalPreview(null);
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                  >
                    <option value="RESTING">Activity: Resting</option>
                    <option value="WALKING">Activity: Walking</option>
                    <option value="FARM_WORK">Activity: Farm Work</option>
                  </select>
                  <select
                    value={recentHeatExposure}
                    onChange={(e) => {
                      setRecentHeatExposure(e.target.value);
                      setEvalPreview(null);
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                  >
                    <option value="NONE">Heat: None</option>
                    <option value="PROLONGED">Heat: Prolonged Sun</option>
                    <option value="EXTREME">Heat: Extreme</option>
                  </select>
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={restingBefore}
                    onChange={(e) => {
                      setRestingBefore(e.target.checked);
                      setEvalPreview(null);
                    }}
                  />
                  Seated 5-min rest completed before BP
                </label>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {SYMPTOM_OPTIONS.map((sym) => {
                    const active = selectedSymptoms.includes(sym.code);
                    return (
                      <button
                        key={sym.code}
                        type="button"
                        onClick={() => toggleSymptom(sym.code)}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          active
                            ? "bg-red-600 text-white"
                            : "border border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200"
                        }`}
                      >
                        {sym.label}
                      </button>
                    );
                  })}
                </div>

                <input
                  value={fieldNote}
                  onChange={(e) => setFieldNote(e.target.value)}
                  placeholder="Optional field note..."
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
              </div>

              {/* Rule Engine Risk Preview */}
              <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800">
                    Rule Engine Risk Result
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void evaluateUsingRuleEngine()}
                    isLoading={evaluating}
                  >
                    Evaluate Risk
                  </Button>
                </div>

                {evalPreview ? (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <ScreeningRiskBadge level={evalPreview.riskLevel} />
                      <span className="text-[11px] font-mono text-slate-500">
                        {evalPreview.evidence.ageGroupDisplayName}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-slate-800">
                      {evalPreview.primaryReason}
                    </p>
                    <p className="text-[11px] text-slate-600">
                      Next Action: {evalPreview.requiredNextAction}
                    </p>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500">
                    Evaluates automatically on save using `@swasthsetu/rule-engine`.
                  </p>
                )}
              </div>

              {/* Primary Submit Button */}
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmitScreening()}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 py-3 text-sm font-bold text-white shadow-md hover:bg-emerald-800 disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                {submitting
                  ? "Syncing to Server..."
                  : isOnline
                    ? "Save Visit & Sync Live Now"
                    : "Save Visit Offline to Device Queue"}
              </button>
            </>
          ) : (
            /* Sync Queue Tab */
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3">
                <div>
                  <p className="text-xs font-bold text-slate-800">
                    {pendingCount} Pending Offline Upload(s)
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {priorityAlerts.length} server priority alert(s) active
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => void handleSyncPendingOffline()}
                  isLoading={submitting}
                  disabled={pendingCount === 0}
                >
                  Sync Now
                </Button>
              </div>

              {queue.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-slate-500">
                  <CloudOff className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                  No local visits queued yet in this emulator tab. Record a visit in New Screening.
                </div>
              ) : (
                queue.map((entry) => (
                  <div
                    key={entry.localId}
                    className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-800">{entry.patientName}</span>
                      <ScreeningRiskBadge level={entry.screeningRiskLevel} />
                    </div>
                    <p className="text-[11px] text-slate-600">{entry.summary}</p>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-400">
                        {new Date(entry.createdAtUtc).toLocaleTimeString("en-IN")}
                      </span>
                      {entry.status === "SYNCED" ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Server Confirmed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                          <AlertTriangle className="h-3.5 w-3.5" /> Waiting for Sync
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
