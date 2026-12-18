import type { ReferralStatus, ScreeningRiskLevel } from "@/types/domain";

export interface MeasurementEvidenceView {
  measurementType: string;
  recordedValue: number;
  recordedUnit: string;
  normalizedValueText?: string;
  isRepeatMeasurement: boolean;
  measuredAtUtc: string;
  contextNote?: string;
}

export interface DoctorScreeningEvidenceRecord {
  id: string;
  isSyntheticDemo: true;
  patientLabel: string;
  villageName: string;
  ageSummary: string;
  ageGroup: string;
  ageEstimated: boolean;
  pregnancyOverlay: "NONE" | "MATERNAL_PREGNANCY" | "MATERNAL_POSTPARTUM";
  riskLevel: ScreeningRiskLevel;
  primaryReason: string;
  requiredNextAction: string;
  referralStatus: ReferralStatus;
  ruleVersion: string;
  ruleIds: string[];
  ruleApprovalStatus: "REFERENCE_ONLY" | "NEEDS_CLINICAL_REVIEW" | "ACTIVE";
  measurements: MeasurementEvidenceView[];
  symptoms: string[];
  activityContext: {
    recentActivity: string;
    recentHeatExposure: string;
    restingBeforeMeasurement: boolean;
    measurementQuality: string;
    interpretationText: string;
  };
  evaluatedAtUtc: string;
}

export interface SupervisorAggregateRiskSummary {
  villageId: string;
  villageName: string;
  ruleVersion: string;
  totalScreenings: number;
  greenCount: number;
  amberCount: number;
  orangeCount: number;
  redCount: number;
  pendingReferrals: number;
  openResponseTasks: number;
  isSyntheticDemo: true;
}

export const SYNTHETIC_DOCTOR_EVIDENCE_RECORDS: DoctorScreeningEvidenceRecord[] = [
  {
    id: "ev-demo-newborn-001",
    isSyntheticDemo: true,
    patientLabel: "Baby of Sunita Devi (Synthetic)",
    villageName: "Rampur North (Demo)",
    ageSummary: "3 days — Newborn (0–6 days)",
    ageGroup: "NEWBORN",
    ageEstimated: false,
    pregnancyOverlay: "NONE",
    riskLevel: "RED",
    primaryReason: "Newborn (0–6 days) temperature >= 38.0°C is an urgent young-infant danger sign.",
    requiredNextAction: "Initiate urgent newborn referral to PHC/SNCU immediately.",
    referralStatus: "NEW",
    ruleVersion: "ref-v1.0.0-draft",
    ruleIds: ["NB_TEMP_HIGH"],
    ruleApprovalStatus: "REFERENCE_ONLY",
    measurements: [
      {
        measurementType: "TEMPERATURE",
        recordedValue: 38.4,
        recordedUnit: "degC",
        isRepeatMeasurement: false,
        measuredAtUtc: "2026-12-17T08:15:00Z",
        contextNote: "AXILLARY",
      },
      {
        measurementType: "RESPIRATORY_RATE",
        recordedValue: 62,
        recordedUnit: "breaths/min",
        isRepeatMeasurement: false,
        measuredAtUtc: "2026-12-17T08:16:00Z",
        contextNote: "calm full 1-min count",
      },
    ],
    symptoms: ["Poor feeding"],
    activityContext: {
      recentActivity: "RESTING",
      recentHeatExposure: "NONE",
      restingBeforeMeasurement: true,
      measurementQuality: "GOOD",
      interpretationText: "Resting baseline; urgent young-infant pathway triggered.",
    },
    evaluatedAtUtc: "2026-12-17T08:17:00Z",
  },
  {
    id: "ev-demo-bp-repeat-002",
    isSyntheticDemo: true,
    patientLabel: "Ramesh Patil (Synthetic)",
    villageName: "Khedgaon East (Demo)",
    ageSummary: "48 years — Adult (40–64 years)",
    ageGroup: "ADULT_MIDDLE",
    ageEstimated: true,
    pregnancyOverlay: "NONE",
    riskLevel: "AMBER",
    primaryReason:
      "Initial BP after exertion exceeded 140/90 mmHg and normalized after proper rest; original reading is preserved without mathematical adjustment.",
    requiredNextAction: "Monitor BP at next scheduled follow-up; seek PHC review if symptoms develop.",
    referralStatus: "REVIEWED",
    ruleVersion: "ref-v1.0.0-draft",
    ruleIds: ["ACTIVITY_BP_INITIAL_ELEVATED_REST_NORMALIZED"],
    ruleApprovalStatus: "REFERENCE_ONLY",
    measurements: [
      {
        measurementType: "BP_SYSTOLIC",
        recordedValue: 148,
        recordedUnit: "mmHg",
        isRepeatMeasurement: false,
        measuredAtUtc: "2026-12-17T09:05:00Z",
        contextNote: "original reading immediately after FARM_WORK",
      },
      {
        measurementType: "BP_SYSTOLIC",
        recordedValue: 128,
        recordedUnit: "mmHg",
        isRepeatMeasurement: true,
        measuredAtUtc: "2026-12-17T09:20:00Z",
        contextNote: "repeat reading after 15 min shaded rest (SITTING)",
      },
    ],
    symptoms: [],
    activityContext: {
      recentActivity: "FARM_WORK",
      recentHeatExposure: "MILD",
      restingBeforeMeasurement: false,
      measurementQuality: "GOOD",
      interpretationText:
        "Activity context noted: both post-activity initial BP and resting repeat BP were preserved for full clinical history.",
    },
    evaluatedAtUtc: "2026-12-17T09:21:00Z",
  },
];

export const SYNTHETIC_SUPERVISOR_RISK_SUMMARIES: SupervisorAggregateRiskSummary[] = [
  {
    villageId: "vil-demo-01",
    villageName: "Rampur North (Demo)",
    ruleVersion: "ref-v1.0.0-draft",
    totalScreenings: 42,
    greenCount: 29,
    amberCount: 8,
    orangeCount: 3,
    redCount: 2,
    pendingReferrals: 4,
    openResponseTasks: 1,
    isSyntheticDemo: true,
  },
  {
    villageId: "vil-demo-02",
    villageName: "Khedgaon East (Demo)",
    ruleVersion: "ref-v1.0.0-draft",
    totalScreenings: 35,
    greenCount: 26,
    amberCount: 6,
    orangeCount: 2,
    redCount: 1,
    pendingReferrals: 2,
    openResponseTasks: 1,
    isSyntheticDemo: true,
  },
];
