import type { AdvisoryItem, HealthVisit, Household, Patient } from "../data/seedAndStore";

const RULE_SET_ID = "00000000-0000-4000-9000-000000000400";
const DEMO_DEVICE_ID = "22222222-2222-4222-8222-222222222600";

function toUuidString(rawId: string): string {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (uuidRegex.test(rawId)) return rawId;
  let hash = 0;
  for (let i = 0; i < rawId.length; i++) {
    hash = (hash * 31 + rawId.charCodeAt(i)) >>> 0;
  }
  const hex = hash.toString(16).padStart(8, "0");
  return `aaaaaaaa-0000-4000-8000-${hex}0000`.slice(0, 36);
}

export async function loginAshaOnline(identifier: string, password: string): Promise<string | null> {
  try {
    const res = await fetch("/api/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier, password, surface: "ANDROID" }),
    });
    const json = (await res.json()) as { ok?: boolean; data?: { accessToken?: string } };
    if (res.ok && json.ok && json.data?.accessToken) {
      return json.data.accessToken;
    }
    return null;
  } catch {
    return null;
  }
}

export async function fetchMobileBootstrap(token: string): Promise<AdvisoryItem[]> {
  try {
    const res = await fetch("/api/v1/mobile/bootstrap", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return [];
    const json = (await res.json()) as {
      ok?: boolean;
      data?: {
        doctorAdviceInbox?: Array<{
          id: string;
          patient_id: string;
          patient_name?: string;
          advice_text: string;
          recommend_repeat_screening?: boolean;
          recommend_phc_attendance?: boolean;
          delivery_status?: string;
          created_at: string;
        }>;
        advisories?: Array<{
          id: string;
          title: string;
          message_body: string;
          priority: string;
          published_at: string;
        }>;
      };
    };
    if (!json.ok || !json.data) return [];

    const adviceItems: AdvisoryItem[] = (json.data.doctorAdviceInbox ?? []).map((d) => ({
      id: d.id,
      type: "DOCTOR_ADVICE",
      title: `${d.recommend_phc_attendance ? "PHC Visit" : "Doctor Advice"} — ${d.patient_name ?? "Patient"}`,
      titleHi: `डॉक्टर सलाह — ${d.patient_name ?? "रोगी"}`,
      message: d.advice_text,
      messageHi: d.advice_text,
      authorName: "PHC Medical Officer",
      authorRole: "Doctor",
      patientId: d.patient_id,
      villageName: "Assigned PHC Village",
      isHighPriority: Boolean(d.recommend_phc_attendance),
      createdAt: d.created_at,
      isRead: d.delivery_status === "READ_BY_ASHA",
    }));

    const supervisorItems: AdvisoryItem[] = (json.data.advisories ?? []).map((a) => ({
      id: a.id,
      type: "SUPERVISOR_ADVISORY",
      title: a.title,
      titleHi: a.title,
      message: a.message_body,
      messageHi: a.message_body,
      authorName: "Block Supervisor",
      authorRole: "Supervisor",
      villageName: "Block PHC Catchment",
      isHighPriority: a.priority === "HIGH" || a.priority === "URGENT",
      createdAt: a.published_at,
      isRead: false,
    }));

    return [...adviceItems, ...supervisorItems].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  } catch {
    return [];
  }
}

export async function syncPendingRecordsToBackend(params: {
  families: Household[];
  patients: Patient[];
  visits: HealthVisit[];
  allPatients: Patient[];
}): Promise<{
  ok: boolean;
  acceptedIds: string[];
  failed: Array<{ id: string; reason: string }>;
  advisories: AdvisoryItem[];
  message: string;
}> {
  const token = await loginAshaOnline("asha.kavita@swasthsetu.demo", "DemoAsha#2026");
  if (!token) {
    return {
      ok: false,
      acceptedIds: [],
      failed: [],
      advisories: [],
      message: "Backend server (:4000) unreachable — records kept safely in phone queue.",
    };
  }

  const pulledAdvisories = await fetchMobileBootstrap(token);

  if (params.families.length === 0 && params.patients.length === 0 && params.visits.length === 0) {
    return {
      ok: true,
      acceptedIds: [],
      failed: [],
      advisories: pulledAdvisories,
      message:
        pulledAdvisories.length > 0
          ? `All visits synced • ${pulledAdvisories.length} live Doctor/Supervisor update(s) ready.`
          : "All village records are already synced.",
    };
  }

  const patientById = new Map(params.allPatients.map((p) => [p.id, p]));
  const items: Array<{
    clientEventUuid: string;
    entityType: "HOUSEHOLD" | "HOUSEHOLD_MEMBER" | "HEALTH_VISIT";
    payload: Record<string, unknown>;
  }> = [];

  for (const fam of params.families) {
    items.push({
      clientEventUuid: toUuidString(fam.id),
      entityType: "HOUSEHOLD",
      payload: {
        villageId: toUuidString(fam.villageId),
        householdLabel: fam.householdCode || fam.id.slice(0, 32),
        headOfHouseholdName: fam.headName || "Household Head",
        minimalAddress: `${fam.houseNumber}, ${fam.locality}`,
      },
    });
  }

  for (const pat of params.patients) {
    items.push({
      clientEventUuid: toUuidString(pat.id),
      entityType: "HOUSEHOLD_MEMBER",
      payload: {
        householdId: toUuidString(pat.familyId),
        villageId: toUuidString(pat.villageId),
        fullName: pat.fullName,
        approxAgeYears: Math.max(0, Math.min(130, pat.ageYears)),
        gender: pat.gender === "M" ? "MALE" : pat.gender === "O" ? "OTHER" : "FEMALE",
        categoryCodes: pat.isPregnant
          ? ["PREGNANT"]
          : pat.ageYears < 5
            ? ["CHILD_UNDER_5"]
            : pat.ageYears >= 60
              ? ["ELDERLY"]
              : ["GENERAL"],
      },
    });
  }

  for (const vis of params.visits) {
    const patient = patientById.get(vis.patientId);
    const vitals: Array<Record<string, unknown>> = [];
    if (vis.bpSystolic) {
      vitals.push({ measurementType: "BP_SYSTOLIC", numericValue: vis.bpSystolic, unit: "mmHg", measuredAtUtc: vis.recordedAt, source: "DEVICE_MANUAL" });
    }
    if (vis.bpDiastolic) {
      vitals.push({ measurementType: "BP_DIASTOLIC", numericValue: vis.bpDiastolic, unit: "mmHg", measuredAtUtc: vis.recordedAt, source: "DEVICE_MANUAL" });
    }
    if (vis.temperatureF) {
      vitals.push({ measurementType: "TEMPERATURE", numericValue: vis.temperatureF, unit: "degF", measuredAtUtc: vis.recordedAt, source: "DEVICE_MANUAL" });
    }
    if (vis.spo2) {
      vitals.push({ measurementType: "SPO2", numericValue: vis.spo2, unit: "percent", measuredAtUtc: vis.recordedAt, source: "DEVICE_MANUAL" });
    }
    if (vis.respiratoryRate) {
      vitals.push({ measurementType: "RESPIRATORY_RATE", numericValue: vis.respiratoryRate, unit: "breaths/min", measuredAtUtc: vis.recordedAt, source: "DEVICE_MANUAL" });
    }
    if (vis.bloodSugarRbs) {
      vitals.push({ measurementType: "BLOOD_SUGAR", numericValue: vis.bloodSugarRbs, unit: "mg/dL", measuredAtUtc: vis.recordedAt, source: "DEVICE_MANUAL" });
    }

    items.push({
      clientEventUuid: toUuidString(vis.id),
      entityType: "HEALTH_VISIT",
      payload: {
        patientId: toUuidString(vis.patientId),
        householdId: toUuidString(patient?.familyId ?? vis.patientId),
        villageId: toUuidString(vis.villageId),
        primaryCategoryCode: patient?.isPregnant ? "PREGNANT" : "GENERAL",
        recordedAtUtc: vis.recordedAt,
        originMode: "OFFLINE",
        vitals,
        symptoms: vis.symptoms.map((s) => ({ symptomCode: s, symptomLabel: s.replace(/_/g, " ") })),
        activityContext: vis.activityContext,
        fieldNoteText: vis.notes,
        evaluation: {
          ruleSetId: RULE_SET_ID,
          ruleVersion: "placeholder-dev-v0",
          riskCategory: vis.riskLevel,
          screeningRiskLevel: vis.screeningRiskLevel,
          evaluationSource: "LOCAL_DEVICE",
          evaluatedAtUtc: vis.recordedAt,
          reasons:
            vis.riskReasons.length > 0
              ? vis.riskReasons.map((r) => ({ reasonCode: "LOCAL_RULE", reasonText: r }))
              : [{ reasonCode: "LOCAL_RULE", reasonText: "Routine screening recorded" }],
        },
      },
    });
  }

  try {
    const res = await fetch("/api/v1/sync/batches", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        clientBatchUuid: crypto.randomUUID(),
        deviceUuid: DEMO_DEVICE_ID,
        clientAppVersion: "1.0.0-web-phone",
        batchCreatedAtUtc: new Date().toISOString(),
        items,
      }),
    });

    const json = (await res.json()) as {
      ok?: boolean;
      data?: {
        acceptedCount: number;
        rejectedCount: number;
        acks: Array<{ clientEventUuid: string; status: string; errorMessageSafe?: string }>;
      };
      error?: { message?: string };
    };

    if (!res.ok || !json.ok || !json.data) {
      return {
        ok: false,
        acceptedIds: [],
        failed: [],
        advisories: pulledAdvisories,
        message: json.error?.message ?? `Sync HTTP ${res.status}`,
      };
    }

    const acceptedIds = json.data.acks
      .filter((a) => a.status === "ACCEPTED")
      .map((a) => a.clientEventUuid);
    const failed = json.data.acks
      .filter((a) => a.status !== "ACCEPTED")
      .map((a) => ({ id: a.clientEventUuid, reason: a.errorMessageSafe ?? a.status }));

    return {
      ok: failed.length === 0,
      acceptedIds,
      failed,
      advisories: pulledAdvisories,
      message:
        failed.length === 0
          ? `Synced ${acceptedIds.length} record(s) to Doctor & Supervisor portals.`
          : `Synced ${acceptedIds.length}; ${failed.length} record(s) need retry.`,
    };
  } catch {
    return {
      ok: false,
      acceptedIds: [],
      failed: [],
      advisories: pulledAdvisories,
      message: "Network timeout while syncing batch.",
    };
  }
}
