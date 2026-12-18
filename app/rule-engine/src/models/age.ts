export type AgeGroup =
  | "NEWBORN"
  | "YOUNG_INFANT"
  | "INFANT"
  | "TODDLER_PRESCHOOL"
  | "CHILD"
  | "ADOLESCENT"
  | "ADULT_YOUNG"
  | "ADULT_MIDDLE"
  | "OLDER_ADULT";

export type PatientSex = "FEMALE" | "MALE" | "OTHER" | "UNDISCLOSED";

export type PregnancyStatus = "NONE" | "PREGNANT" | "POSTPARTUM";

export type AgeUncertaintyPrecision = "EXACT_DOB" | "DAYS" | "MONTHS" | "YEARS";

export interface AgeGroupDefinition {
  code: AgeGroup;
  displayName: string;
  ageRangeLabel: string;
  requiresPaediatricBpTable: boolean;
  supportsPosturalBpWorkflow: boolean;
}

export const AGE_GROUP_DEFINITIONS: Record<AgeGroup, AgeGroupDefinition> = {
  NEWBORN: {
    code: "NEWBORN",
    displayName: "Newborn",
    ageRangeLabel: "0–6 days",
    requiresPaediatricBpTable: false,
    supportsPosturalBpWorkflow: false,
  },
  YOUNG_INFANT: {
    code: "YOUNG_INFANT",
    displayName: "Young infant",
    ageRangeLabel: "7–59 days",
    requiresPaediatricBpTable: false,
    supportsPosturalBpWorkflow: false,
  },
  INFANT: {
    code: "INFANT",
    displayName: "Infant",
    ageRangeLabel: "2–11 months",
    requiresPaediatricBpTable: false,
    supportsPosturalBpWorkflow: false,
  },
  TODDLER_PRESCHOOL: {
    code: "TODDLER_PRESCHOOL",
    displayName: "Toddler / preschool",
    ageRangeLabel: "1–4 years",
    requiresPaediatricBpTable: false,
    supportsPosturalBpWorkflow: false,
  },
  CHILD: {
    code: "CHILD",
    displayName: "Child",
    ageRangeLabel: "5–9 years",
    requiresPaediatricBpTable: true,
    supportsPosturalBpWorkflow: false,
  },
  ADOLESCENT: {
    code: "ADOLESCENT",
    displayName: "Adolescent",
    ageRangeLabel: "10–17 years",
    requiresPaediatricBpTable: true,
    supportsPosturalBpWorkflow: false,
  },
  ADULT_YOUNG: {
    code: "ADULT_YOUNG",
    displayName: "Adult (18–39)",
    ageRangeLabel: "18–39 years",
    requiresPaediatricBpTable: false,
    supportsPosturalBpWorkflow: false,
  },
  ADULT_MIDDLE: {
    code: "ADULT_MIDDLE",
    displayName: "Adult (40–64)",
    ageRangeLabel: "40–64 years",
    requiresPaediatricBpTable: false,
    supportsPosturalBpWorkflow: false,
  },
  OLDER_ADULT: {
    code: "OLDER_ADULT",
    displayName: "Older adult",
    ageRangeLabel: "65+ years",
    requiresPaediatricBpTable: false,
    supportsPosturalBpWorkflow: true,
  },
};

export interface PatientAgeInput {
  patientId?: string;
  /** Preferred exact birth date in YYYY-MM-DD format */
  dateOfBirth?: string;
  /** Approximate age inputs used only when DOB is unavailable */
  approxAgeDays?: number;
  approxAgeMonths?: number;
  approxAgeYears?: number;
  sex: PatientSex;
  pregnancyStatus?: PregnancyStatus;
  gestationWeeks?: number;
  postpartumDays?: number;
  /** Reference UTC timestamp used to compute age; defaults to evaluation timestamp */
  referenceDateUtc?: string;
}

export interface AgeUncertaintyMetadata {
  precision: AgeUncertaintyPrecision;
  minEstimatedDays: number;
  maxEstimatedDays: number;
  crossesClinicalBoundary: boolean;
  warningText?: string;
}

export interface PregnancyOverlay {
  applicable: boolean;
  status: PregnancyStatus;
  gestationWeeks?: number;
  postpartumDays?: number;
  overlayCode: "NONE" | "MATERNAL_PREGNANCY" | "MATERNAL_POSTPARTUM";
}

export interface PatientAgeProfile {
  patientId?: string;
  sex: PatientSex;
  dateOfBirth?: string;
  exactDays: number;
  completedMonths: number;
  completedYears: number;
  ageGroup: AgeGroup;
  ageGroupDisplayName: string;
  ageRangeLabel: string;
  isEstimated: boolean;
  uncertainty: AgeUncertaintyMetadata;
  pregnancyOverlay: PregnancyOverlay;
  resolvedAtUtc: string;
}
