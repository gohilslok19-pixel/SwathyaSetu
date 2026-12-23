export type SyncStatus = "PENDING_SYNC" | "SYNCED" | "SYNC_FAILED" | "LOCAL_ONLY";
export type RiskLevel = "CRITICAL" | "WARNING" | "NORMAL";
export type ReferralStatus = "NEW" | "REVIEWED" | "REFERRED" | "TREATED";
export type GenderCode = "F" | "M" | "O";

export interface Household {
  id: string;
  householdCode: string;
  villageId: string;
  villageName: string;
  headName: string;
  houseNumber: string;
  locality: string;
  phone?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  syncStatus: SyncStatus;
}

export interface Patient {
  id: string;
  familyId: string;
  villageId: string;
  villageName: string;
  houseNumber: string;
  fullName: string;
  ageYears: number;
  ageMonths?: number;
  gender: GenderCode;
  categories: string[];
  isPregnant: boolean;
  gestationWeeks?: number;
  riskLevel: RiskLevel;
  referralStatus: ReferralStatus;
  latestReason?: string;
  ashaName: string;
  lastVisitAt?: string;
  nextFollowUpAt?: string;
  followUpNote?: string;
  createdAt: string;
  updatedAt: string;
  syncStatus: SyncStatus;
}

export interface HealthVisit {
  id: string;
  patientId: string;
  patientName: string;
  villageId: string;
  recordedBy: string;
  deviceId: string;
  visitType: string;
  bpSystolic?: number;
  bpDiastolic?: number;
  bloodSugarRbs?: number;
  temperatureF?: number;
  spo2?: number;
  hemoglobin?: number;
  respiratoryRate?: number;
  wateryStools24h?: number;
  symptoms: string[];
  notes?: string;
  riskLevel: RiskLevel;
  screeningRiskLevel: "RED" | "ORANGE" | "AMBER" | "GREEN";
  riskScore: number;
  riskReasons: string[];
  ruleVersion: string;
  recordedAt: string;
  syncStatus: SyncStatus;
  lastSyncError?: string;
  retryCount: number;
  activityContext?: {
    recent_activity: string;
    recent_heat_exposure: string;
    resting_before_measurement: boolean;
  };
}

export interface AdvisoryItem {
  id: string;
  type: "DOCTOR_ADVICE" | "SUPERVISOR_ADVISORY";
  title: string;
  titleHi: string;
  message: string;
  messageHi: string;
  authorName: string;
  authorRole: string;
  patientId?: string;
  villageName: string;
  isHighPriority: boolean;
  createdAt: string;
  isRead: boolean;
}

export interface SyncActivityItem {
  id: string;
  recordType: "FAMILY" | "PATIENT" | "VISIT";
  recordId: string;
  title: string;
  subtitle: string;
  status: SyncStatus;
  attemptCount: number;
  errorMessage?: string;
  updatedAt: string;
}

export interface AppLocalStore {
  user: {
    id: string;
    workerCode: string;
    email: string;
    fullName: string;
    role: string;
    villageId: string;
    villageName: string;
    phcName: string;
    phcPhone: string;
    deviceId: string;
  };
  loggedIn: boolean;
  pin?: string;
  failedAttempts: number;
  lockedUntilMs: number;
  language: "en" | "hi";
  isOnline: boolean;
  voiceInputEnabled: boolean;
  lastSyncedAt: string;
  families: Household[];
  patients: Patient[];
  visits: HealthVisit[];
  advisories: AdvisoryItem[];
  syncQueue: SyncActivityItem[];
}

export const DEMO_VILLAGE_ID = "00000000-0000-4000-9000-000000000020";
export const DEMO_USER_ID = "00000000-0000-4000-8000-000000000301";
export const DEMO_DEVICE_ID = "22222222-2222-4222-8222-222222222600";
export const STORAGE_KEY = "swasthsetu_asha_phone_web_v1";

function isoDaysAgo(days: number, time = "09:30:00"): string {
  const d = new Date(Date.now() - days * 86_400_000);
  return `${d.toISOString().slice(0, 10)}T${time}Z`;
}

export function createInitialStore(): AppLocalStore {
  const fam1 = "10000000-0000-4000-8000-000000000014";
  const fam2 = "10000000-0000-4000-8000-000000000019";
  const fam3 = "10000000-0000-4000-8000-000000000022";

  const p1 = "20000000-0000-4000-8000-000000000001";
  const p2 = "20000000-0000-4000-8000-000000000002";
  const p3 = "20000000-0000-4000-8000-000000000003";
  const p4 = "20000000-0000-4000-8000-000000000004";

  return {
    user: {
      id: DEMO_USER_ID,
      workerCode: "ASHA-DEMO-01",
      email: "asha.kavita@swasthsetu.demo",
      fullName: "Kavita Demo Worker",
      role: "ASHA",
      villageId: DEMO_VILLAGE_ID,
      villageName: "Devpur Demo Village",
      phcName: "PHC Devpur Demo",
      phcPhone: "+91 522 284 1902",
      deviceId: DEMO_DEVICE_ID,
    },
    loggedIn: false,
    pin: undefined,
    failedAttempts: 0,
    lockedUntilMs: 0,
    language: "en",
    isOnline: true,
    voiceInputEnabled: true,
    lastSyncedAt: isoDaysAgo(0, "07:15:00"),
    families: [
      {
        id: fam1,
        householdCode: "HH-RMP-014",
        villageId: DEMO_VILLAGE_ID,
        villageName: "Devpur Demo Village",
        headName: "Ramesh Yadav",
        houseNumber: "House #14",
        locality: "East Tola",
        phone: "9876501401",
        createdBy: DEMO_USER_ID,
        createdAt: isoDaysAgo(5, "08:00:00"),
        updatedAt: isoDaysAgo(0, "09:15:00"),
        syncStatus: "SYNC_FAILED",
      },
      {
        id: fam2,
        householdCode: "HH-RMP-019",
        villageId: DEMO_VILLAGE_ID,
        villageName: "Devpur Demo Village",
        headName: "Suresh Kumar",
        houseNumber: "House #19",
        locality: "Temple Ward",
        phone: "9876501902",
        createdBy: DEMO_USER_ID,
        createdAt: isoDaysAgo(6, "10:00:00"),
        updatedAt: isoDaysAgo(1, "11:30:00"),
        syncStatus: "SYNCED",
      },
      {
        id: fam3,
        householdCode: "HH-RMP-022",
        villageId: DEMO_VILLAGE_ID,
        villageName: "Devpur Demo Village",
        headName: "Mahesh Sharma",
        houseNumber: "House #22",
        locality: "North Tola",
        phone: "9876502203",
        createdBy: DEMO_USER_ID,
        createdAt: isoDaysAgo(4, "09:00:00"),
        updatedAt: isoDaysAgo(2, "10:15:00"),
        syncStatus: "SYNCED",
      },
    ],
    patients: [
      {
        id: p1,
        familyId: fam1,
        villageId: DEMO_VILLAGE_ID,
        villageName: "Devpur Demo Village",
        houseNumber: "House #14",
        fullName: "Sunita Devi",
        ageYears: 28,
        gender: "F",
        categories: ["pregnant", "high_bp"],
        isPregnant: true,
        gestationWeeks: 28,
        riskLevel: "CRITICAL",
        referralStatus: "NEW",
        latestReason: "High BP (170/112) & headache / swelling",
        ashaName: "Kavita Demo Worker",
        lastVisitAt: isoDaysAgo(0, "09:42:00"),
        nextFollowUpAt: isoDaysAgo(0, "10:00:00"),
        followUpNote: "Urgent BP & PHC referral check",
        createdAt: isoDaysAgo(14, "09:00:00"),
        updatedAt: isoDaysAgo(0, "09:42:00"),
        syncStatus: "PENDING_SYNC",
      },
      {
        id: p2,
        familyId: fam2,
        villageId: DEMO_VILLAGE_ID,
        villageName: "Devpur Demo Village",
        houseNumber: "House #19",
        fullName: "Aarav Kumar",
        ageYears: 3,
        ageMonths: 36,
        gender: "M",
        categories: ["child_under_5"],
        isPregnant: false,
        riskLevel: "WARNING",
        referralStatus: "NEW",
        latestReason: "Moderate Fever (101.6 °F) & cough for 2 days",
        ashaName: "Kavita Demo Worker",
        lastVisitAt: isoDaysAgo(2, "11:20:00"),
        nextFollowUpAt: isoDaysAgo(0, "09:30:00"),
        followUpNote: "Re-check temperature & respiratory rate",
        createdAt: isoDaysAgo(20, "10:00:00"),
        updatedAt: isoDaysAgo(2, "11:20:00"),
        syncStatus: "SYNCED",
      },
      {
        id: p3,
        familyId: fam3,
        villageId: DEMO_VILLAGE_ID,
        villageName: "Devpur Demo Village",
        houseNumber: "House #22",
        fullName: "Kavita Sharma",
        ageYears: 34,
        gender: "F",
        categories: ["diabetes"],
        isPregnant: false,
        riskLevel: "WARNING",
        referralStatus: "REVIEWED",
        latestReason: "Blood sugar 218 mg/dL (Rule ≥ 200)",
        ashaName: "Kavita Demo Worker",
        lastVisitAt: isoDaysAgo(6, "08:50:00"),
        nextFollowUpAt: isoDaysAgo(1, "09:00:00"),
        followUpNote: "Blood sugar re-check (218 mg/dL)",
        createdAt: isoDaysAgo(30, "08:00:00"),
        updatedAt: isoDaysAgo(6, "08:50:00"),
        syncStatus: "SYNCED",
      },
      {
        id: p4,
        familyId: fam1,
        villageId: DEMO_VILLAGE_ID,
        villageName: "Devpur Demo Village",
        houseNumber: "House #14",
        fullName: "Ram Prasad",
        ageYears: 64,
        gender: "M",
        categories: ["elderly"],
        isPregnant: false,
        riskLevel: "NORMAL",
        referralStatus: "TREATED",
        latestReason: "Vitals within normal thresholds",
        ashaName: "Kavita Demo Worker",
        lastVisitAt: isoDaysAgo(0, "07:15:00"),
        nextFollowUpAt: isoDaysAgo(-4, "09:00:00"),
        followUpNote: "Routine BP check",
        createdAt: isoDaysAgo(25, "07:00:00"),
        updatedAt: isoDaysAgo(0, "07:15:00"),
        syncStatus: "SYNCED",
      },
    ],
    visits: [
      {
        id: "30000000-0000-4000-8000-000000000103",
        patientId: p1,
        patientName: "Sunita Devi",
        villageId: DEMO_VILLAGE_ID,
        recordedBy: DEMO_USER_ID,
        deviceId: DEMO_DEVICE_ID,
        visitType: "Urgent ANC Visit",
        bpSystolic: 170,
        bpDiastolic: 112,
        bloodSugarRbs: 118,
        temperatureF: 98.6,
        spo2: 97,
        hemoglobin: 9.4,
        symptoms: ["headache", "swelling"],
        notes: "Pedal swelling and severe headache with elevated BP.",
        riskLevel: "CRITICAL",
        screeningRiskLevel: "RED",
        riskScore: 4.5,
        riskReasons: [
          "Blood Pressure: 170/112 mmHg (Rule ≥ 160/100)",
          "Danger Signs: Swelling, Headache",
        ],
        ruleVersion: "1.0.0",
        recordedAt: isoDaysAgo(0, "09:42:00"),
        syncStatus: "PENDING_SYNC",
        retryCount: 0,
      },
      {
        id: "30000000-0000-4000-8000-000000000102",
        patientId: p1,
        patientName: "Sunita Devi",
        villageId: DEMO_VILLAGE_ID,
        recordedBy: DEMO_USER_ID,
        deviceId: DEMO_DEVICE_ID,
        visitType: "BP Follow-up",
        bpSystolic: 148,
        bpDiastolic: 94,
        bloodSugarRbs: 114,
        temperatureF: 98.6,
        spo2: 98,
        hemoglobin: 9.8,
        symptoms: ["headache"],
        notes: "Mild headache noted; advised rest and salt reduction.",
        riskLevel: "WARNING",
        screeningRiskLevel: "ORANGE",
        riskScore: 1.5,
        riskReasons: ["Blood Pressure: 148/94 mmHg (Rule ≥ 140/90)"],
        ruleVersion: "1.0.0",
        recordedAt: isoDaysAgo(2, "14:20:00"),
        syncStatus: "SYNCED",
        retryCount: 0,
      },
      {
        id: "30000000-0000-4000-8000-000000000104",
        patientId: p2,
        patientName: "Aarav Kumar",
        villageId: DEMO_VILLAGE_ID,
        recordedBy: DEMO_USER_ID,
        deviceId: DEMO_DEVICE_ID,
        visitType: "Pediatric Fever Check",
        temperatureF: 101.6,
        spo2: 96,
        symptoms: ["fever", "cough"],
        notes: "Temp 101.6 °F; hydration advised.",
        riskLevel: "WARNING",
        screeningRiskLevel: "AMBER",
        riskScore: 1.3,
        riskReasons: ["Temperature: 101.6 °F (Rule ≥ 100.4 °F)"],
        ruleVersion: "1.0.0",
        recordedAt: isoDaysAgo(2, "11:20:00"),
        syncStatus: "SYNCED",
        retryCount: 0,
      },
      {
        id: "30000000-0000-4000-8000-000000000106",
        patientId: p4,
        patientName: "Ram Prasad",
        villageId: DEMO_VILLAGE_ID,
        recordedBy: DEMO_USER_ID,
        deviceId: DEMO_DEVICE_ID,
        visitType: "Routine Elderly Follow-up",
        bpSystolic: 124,
        bpDiastolic: 78,
        bloodSugarRbs: 104,
        temperatureF: 98.2,
        spo2: 98,
        hemoglobin: 12.1,
        symptoms: [],
        notes: "Routine BP normal.",
        riskLevel: "NORMAL",
        screeningRiskLevel: "GREEN",
        riskScore: 0,
        riskReasons: [],
        ruleVersion: "1.0.0",
        recordedAt: isoDaysAgo(0, "07:15:00"),
        syncStatus: "SYNCED",
        retryCount: 0,
      },
    ],
    advisories: [
      {
        id: "adv-doc-1",
        type: "DOCTOR_ADVICE",
        title: "PHC Visit for Sunita Devi",
        titleHi: "सुनीता देवी के लिए पीएचसी विज़िट",
        message: "Please arrange a PHC visit for this patient tomorrow.",
        messageHi: "कृपया इस मरीज के लिए कल पीएचसी विज़िट की व्यवस्था करें।",
        authorName: "Dr. Meera Kulkarni",
        authorRole: "PHC Medical Officer",
        patientId: p1,
        villageName: "Devpur Demo Village",
        isHighPriority: true,
        createdAt: isoDaysAgo(0, "08:30:00"),
        isRead: false,
      },
      {
        id: "adv-sup-1",
        type: "SUPERVISOR_ADVISORY",
        title: "Village Fever Screening Drive",
        titleHi: "गाँव में बुखार जांच अभियान",
        message:
          "Fever screening is being increased in your village. Please check households as advised.",
        messageHi: "आपके गाँव में बुखार की जांच बढ़ाई जा रही है। कृपया सलाह के अनुसार घरों की जांच करें।",
        authorName: "Rajesh Deshmukh",
        authorRole: "Block Health Office",
        villageName: "Devpur Demo Village",
        isHighPriority: false,
        createdAt: isoDaysAgo(1, "16:00:00"),
        isRead: true,
      },
    ],
    syncQueue: [
      {
        id: "sq-sunita-visit",
        recordType: "VISIT",
        recordId: "30000000-0000-4000-8000-000000000103",
        title: "Sunita Devi • Visit",
        subtitle: "Waiting for network",
        status: "PENDING_SYNC",
        attemptCount: 0,
        updatedAt: isoDaysAgo(0, "09:42:00"),
      },
      {
        id: "sq-sunita-patient",
        recordType: "PATIENT",
        recordId: p1,
        title: "Sunita Devi • Patient Profile",
        subtitle: "House #14 • Queued locally",
        status: "PENDING_SYNC",
        attemptCount: 0,
        updatedAt: isoDaysAgo(0, "09:41:00"),
      },
      {
        id: "sq-house14-reg",
        recordType: "FAMILY",
        recordId: fam1,
        title: "House #14 • Registration",
        subtitle: "HH-RMP-014 • Upload interrupted",
        status: "SYNC_FAILED",
        attemptCount: 1,
        errorMessage: "Connection timed out before server acknowledgment. Record remains safely queued locally.",
        updatedAt: isoDaysAgo(0, "09:15:00"),
      },
      {
        id: "sq-ramprasad-visit",
        recordType: "VISIT",
        recordId: "30000000-0000-4000-8000-000000000106",
        title: "Ram Prasad • Follow-up",
        subtitle: "Server confirmed",
        status: "SYNCED",
        attemptCount: 1,
        updatedAt: isoDaysAgo(0, "07:15:00"),
      },
    ],
  };
}

export function loadStore(): AppLocalStore {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialStore();
    return JSON.parse(raw) as AppLocalStore;
  } catch {
    return createInitialStore();
  }
}

export function saveStore(store: AppLocalStore): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage quota errors
  }
}

export function evaluateDeterministicRisk(input: {
  bpSystolic?: number;
  bpDiastolic?: number;
  temperatureF?: number;
  bloodSugarRbs?: number;
  spo2?: number;
  respiratoryRate?: number;
  hemoglobin?: number;
  wateryStools24h?: number;
  symptoms: string[];
  ageYears: number;
  isPregnant: boolean;
}): {
  riskLevel: RiskLevel;
  screeningRiskLevel: "RED" | "ORANGE" | "AMBER" | "GREEN";
  score: number;
  reasons: string[];
} {
  const reasons: string[] = [];
  const tiers = ["GREEN", "AMBER", "ORANGE", "RED"] as const;
  let tierIdx = 0;
  let score = 0;

  const bump = (tier: "RED" | "ORANGE" | "AMBER") => {
    const idx = tiers.indexOf(tier);
    if (idx > tierIdx) tierIdx = idx;
  };

  if (input.bpSystolic !== undefined || input.bpDiastolic !== undefined) {
    const s = input.bpSystolic ?? 0;
    const d = input.bpDiastolic ?? 0;
    if (s >= 180 || d >= 110 || (input.isPregnant && (s >= 160 || d >= 100))) {
      bump("RED");
      score += 3;
      reasons.push(`Blood Pressure: ${s}/${d} mmHg (Rule ≥ ${input.isPregnant ? "160/100" : "180/110"})`);
    } else if (s >= 160 || d >= 100) {
      bump("ORANGE");
      score += 2.2;
      reasons.push(`Blood Pressure: ${s}/${d} mmHg (Rule ≥ 160/100)`);
    } else if (s >= 140 || d >= 90) {
      bump("AMBER");
      score += 1.4;
      reasons.push(`Blood Pressure: ${s}/${d} mmHg (Rule ≥ 140/90)`);
    } else if (s > 0 && s < 90) {
      bump("RED");
      score += 3;
      reasons.push(`Low Systolic BP: ${s} mmHg (< 90 mmHg)`);
    }
  }

  if (input.spo2 !== undefined && input.spo2 > 0) {
    if (input.spo2 < 90) {
      bump("RED");
      score += 3;
      reasons.push(`SpO2: ${input.spo2}% (Rule < 90%)`);
    } else if (input.spo2 <= 93) {
      bump("ORANGE");
      score += 1.8;
      reasons.push(`SpO2: ${input.spo2}% (Rule 90–93%)`);
    }
  }

  if (input.temperatureF !== undefined && input.temperatureF > 0) {
    if (input.temperatureF >= 104 || (input.ageYears === 0 && input.temperatureF >= 100.4)) {
      bump("RED");
      score += 2.8;
      reasons.push(`Temperature: ${input.temperatureF} °F (Urgent Fever Rule)`);
    } else if (input.temperatureF >= 100.4) {
      bump("AMBER");
      score += 1.3;
      reasons.push(`Temperature: ${input.temperatureF} °F (Rule ≥ 100.4 °F)`);
    }
  }

  if (input.respiratoryRate !== undefined && input.respiratoryRate > 0) {
    const rrThreshold = input.ageYears < 1 ? 50 : input.ageYears < 5 ? 40 : 30;
    if (input.respiratoryRate >= rrThreshold) {
      bump(input.ageYears < 5 ? "RED" : "ORANGE");
      score += 2.4;
      reasons.push(`Respiratory Rate: ${input.respiratoryRate}/min (Rule ≥ ${rrThreshold}/min)`);
    }
  }

  if (input.bloodSugarRbs !== undefined && input.bloodSugarRbs >= 200) {
    bump(input.bloodSugarRbs >= 300 ? "RED" : "AMBER");
    score += 1.2;
    reasons.push(`Blood Sugar (RBS): ${input.bloodSugarRbs} mg/dL (Rule ≥ 200 mg/dL)`);
  }

  const dangerSigns = new Set([
    "vaginal_bleeding",
    "reduced_fetal_movement",
    "chest_pain",
    "convulsions",
    "unconscious",
    "chest_indrawing",
    "severe_dehydration",
  ]);
  for (const sym of input.symptoms) {
    if (dangerSigns.has(sym)) {
      bump("RED");
      score += 3;
      reasons.push(`Danger Sign: ${sym.replace(/_/g, " ")}`);
    } else if (sym === "headache" || sym === "swelling" || sym === "persistent_dizziness") {
      bump(input.isPregnant ? "ORANGE" : "AMBER");
      score += 1;
      reasons.push(`Symptom: ${sym.replace(/_/g, " ")}`);
    }
  }

  const screeningRiskLevel = tiers[tierIdx] ?? "GREEN";
  const riskLevel: RiskLevel =
    screeningRiskLevel === "RED"
      ? "CRITICAL"
      : screeningRiskLevel === "ORANGE" || screeningRiskLevel === "AMBER"
        ? "WARNING"
        : "NORMAL";

  return { riskLevel, screeningRiskLevel, score: Number(score.toFixed(1)), reasons };
}
