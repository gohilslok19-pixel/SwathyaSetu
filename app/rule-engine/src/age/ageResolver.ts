import { ManualAgeGroupError, RuleEngineError, RuleValidationError } from "../errors";
import {
  AGE_GROUP_DEFINITIONS,
  type AgeGroup,
  type AgeUncertaintyMetadata,
  type PatientAgeInput,
  type PatientAgeProfile,
  type PregnancyOverlay,
  type PregnancyStatus,
} from "../models/age";

const DOB_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;
const CHILD_BEARING_ELIGIBLE_GROUPS: ReadonlySet<AgeGroup> = new Set([
  "ADOLESCENT",
  "ADULT_YOUNG",
  "ADULT_MIDDLE",
]);

function parseUtcDateOnly(dob: string): { year: number; month: number; day: number; utcMs: number } {
  const match = DOB_REGEX.exec(dob.trim());
  if (!match) {
    throw new RuleValidationError("Invalid dateOfBirth format; expected YYYY-MM-DD.", {
      dateOfBirth: "Expected YYYY-MM-DD.",
    });
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    throw new RuleValidationError("Invalid calendar date in dateOfBirth.", {
      dateOfBirth: "Calendar date does not exist.",
    });
  }
  return { year, month, day, utcMs: dt.getTime() };
}

function parseReferenceUtcDate(referenceDateUtc?: string): Date {
  if (!referenceDateUtc) {
    return new Date();
  }
  const parsed = Date.parse(referenceDateUtc);
  if (Number.isNaN(parsed)) {
    throw new RuleValidationError("Invalid referenceDateUtc timestamp.", {
      referenceDateUtc: "Expected valid ISO-8601 UTC timestamp.",
    });
  }
  return new Date(parsed);
}

function computeCalendarDiff(
  dob: { year: number; month: number; day: number; utcMs: number },
  refDate: Date
): { exactDays: number; completedMonths: number; completedYears: number } {
  const refYear = refDate.getUTCFullYear();
  const refMonth = refDate.getUTCMonth() + 1;
  const refDay = refDate.getUTCDate();
  const refMidnightMs = Date.UTC(refYear, refMonth - 1, refDay);

  if (refMidnightMs < dob.utcMs) {
    throw new RuleEngineError(
      "AGE_RESOLUTION_ERROR",
      "dateOfBirth cannot be in the future relative to referenceDateUtc.",
      { dateOfBirth: "Birth date is after screening reference date." }
    );
  }

  const exactDays = Math.floor((refMidnightMs - dob.utcMs) / MS_PER_DAY);

  let years = refYear - dob.year;
  let months = refMonth - dob.month;
  if (refDay < dob.day) {
    months -= 1;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  return {
    exactDays,
    completedMonths: years * 12 + months,
    completedYears: years,
  };
}

function classifyAgeGroup(exactDays: number, completedYears: number): AgeGroup {
  if (exactDays <= 6) {
    return "NEWBORN";
  }
  if (exactDays <= 59) {
    return "YOUNG_INFANT";
  }
  if (completedYears < 1) {
    return "INFANT";
  }
  if (completedYears <= 4) {
    return "TODDLER_PRESCHOOL";
  }
  if (completedYears <= 9) {
    return "CHILD";
  }
  if (completedYears <= 17) {
    return "ADOLESCENT";
  }
  if (completedYears <= 39) {
    return "ADULT_YOUNG";
  }
  if (completedYears <= 64) {
    return "ADULT_MIDDLE";
  }
  return "OLDER_ADULT";
}

function validateNonNegativeInt(value: number, fieldName: string, max: number): number {
  if (!Number.isInteger(value) || value < 0 || value > max) {
    throw new RuleValidationError(`Invalid ${fieldName}.`, {
      [fieldName]: `Expected an integer between 0 and ${max}.`,
    });
  }
  return value;
}

function resolveApproximateAge(input: PatientAgeInput): {
  exactDays: number;
  completedMonths: number;
  completedYears: number;
  uncertainty: AgeUncertaintyMetadata;
} {
  const hasDays = input.approxAgeDays !== undefined;
  const hasMonths = input.approxAgeMonths !== undefined;
  const hasYears = input.approxAgeYears !== undefined;

  if (hasDays) {
    const days = validateNonNegativeInt(input.approxAgeDays!, "approxAgeDays", 47_450);
    const completedMonths = Math.floor(days / 30);
    const completedYears = Math.floor(days / 365);
    const minDays = Math.max(0, days - 1);
    const maxDays = days + 1;
    const minGroup = classifyAgeGroup(minDays, Math.floor(minDays / 365));
    const maxGroup = classifyAgeGroup(maxDays, Math.floor(maxDays / 365));
    const crosses = minGroup !== maxGroup;
    return {
      exactDays: days,
      completedMonths,
      completedYears,
      uncertainty: {
        precision: "DAYS",
        minEstimatedDays: minDays,
        maxEstimatedDays: maxDays,
        crossesClinicalBoundary: crosses,
        warningText: crosses
          ? "Approximate age in days sits near a newborn/young-infant clinical boundary; confirm exact DOB."
          : "Age recorded from approximate days without verified date of birth.",
      },
    };
  }

  if (hasMonths) {
    const months = validateNonNegativeInt(input.approxAgeMonths!, "approxAgeMonths", 1560);
    const exactDays = months * 30;
    const completedYears = Math.floor(months / 12);
    const minDays = Math.max(0, months * 30 - 15);
    const maxDays = months * 30 + 15;
    const minGroup = classifyAgeGroup(minDays, Math.floor(minDays / 365));
    const maxGroup = classifyAgeGroup(maxDays, Math.floor(maxDays / 365));
    const crosses = minGroup !== maxGroup;
    return {
      exactDays,
      completedMonths: months,
      completedYears,
      uncertainty: {
        precision: "MONTHS",
        minEstimatedDays: minDays,
        maxEstimatedDays: maxDays,
        crossesClinicalBoundary: crosses,
        warningText:
          months <= 2
            ? "Estimated age in months near newborn/young-infant threshold (0–59 days); confirm exact DOB."
            : crosses
              ? "Estimated age in months crosses an age-group clinical boundary."
              : "Age recorded from approximate months without verified date of birth.",
      },
    };
  }

  if (hasYears) {
    const years = validateNonNegativeInt(input.approxAgeYears!, "approxAgeYears", 130);
    const exactDays = years === 0 ? 180 : years * 365;
    const completedMonths = years * 12;
    const minDays = years * 365;
    const maxDays = years * 365 + 364;
    const crosses = years === 0 || years === 1 || years === 5 || years === 10 || years === 18 || years === 40 || years === 65;
    return {
      exactDays,
      completedMonths,
      completedYears: years,
      uncertainty: {
        precision: "YEARS",
        minEstimatedDays: minDays,
        maxEstimatedDays: maxDays,
        crossesClinicalBoundary: crosses,
        warningText:
          years === 0
            ? "Age entered as 0 approximate years cannot distinguish newborn (0–6d), young infant (7–59d), and infant (2–11m); exact DOB or age in days/months is required for under-1 clinical accuracy."
            : crosses
              ? "Approximate age in years sits on an age-group threshold boundary; verify exact DOB when feasible."
              : "Age recorded from approximate years; date of birth not recorded.",
      },
    };
  }

  throw new RuleValidationError(
    "Either dateOfBirth or an approximate age (approxAgeDays, approxAgeMonths, or approxAgeYears) is required.",
    { dateOfBirth: "Provide dateOfBirth or approximate age." }
  );
}

function buildPregnancyOverlay(
  input: PatientAgeInput,
  ageGroup: AgeGroup
): PregnancyOverlay {
  const status: PregnancyStatus = input.pregnancyStatus ?? "NONE";
  if (status === "NONE") {
    return {
      applicable: false,
      status: "NONE",
      overlayCode: "NONE",
    };
  }

  if (input.sex === "MALE") {
    throw new RuleValidationError("Pregnancy/postpartum status cannot be set for male sex.", {
      pregnancyStatus: "Incompatible with recorded sex.",
    });
  }

  if (!CHILD_BEARING_ELIGIBLE_GROUPS.has(ageGroup)) {
    throw new RuleValidationError(
      `Pregnancy/postpartum overlay is not valid for resolved age group ${ageGroup}.`,
      { pregnancyStatus: `Incompatible with age group ${ageGroup}.` }
    );
  }

  if (status === "PREGNANT") {
    if (input.gestationWeeks !== undefined) {
      validateNonNegativeInt(input.gestationWeeks, "gestationWeeks", 45);
    }
    return {
      applicable: true,
      status: "PREGNANT",
      gestationWeeks: input.gestationWeeks,
      overlayCode: "MATERNAL_PREGNANCY",
    };
  }

  if (input.postpartumDays !== undefined) {
    validateNonNegativeInt(input.postpartumDays, "postpartumDays", 365);
  }
  return {
    applicable: true,
    status: "POSTPARTUM",
    postpartumDays: input.postpartumDays,
    overlayCode: "MATERNAL_POSTPARTUM",
  };
}

/**
 * Automatically resolves exact age in days/months/years, clinical screening age group,
 * age uncertainty metadata, and maternal overlay. Manual age-group overrides are rejected.
 */
export function resolvePatientAgeProfile(input: PatientAgeInput): PatientAgeProfile {
  const rawInput = input as unknown as Record<string, unknown>;
  if ("ageGroup" in rawInput || "manualAgeGroup" in rawInput) {
    throw new ManualAgeGroupError();
  }

  const refDate = parseReferenceUtcDate(input.referenceDateUtc);
  const resolvedAtUtc = refDate.toISOString();

  let exactDays: number;
  let completedMonths: number;
  let completedYears: number;
  let isEstimated: boolean;
  let uncertainty: AgeUncertaintyMetadata;
  let cleanDob: string | undefined;

  if (typeof input.dateOfBirth === "string" && input.dateOfBirth.trim() !== "") {
    cleanDob = input.dateOfBirth.trim();
    const parsedDob = parseUtcDateOnly(cleanDob);
    const diff = computeCalendarDiff(parsedDob, refDate);
    exactDays = diff.exactDays;
    completedMonths = diff.completedMonths;
    completedYears = diff.completedYears;
    isEstimated = false;
    uncertainty = {
      precision: "EXACT_DOB",
      minEstimatedDays: exactDays,
      maxEstimatedDays: exactDays,
      crossesClinicalBoundary: false,
    };
  } else {
    const approx = resolveApproximateAge(input);
    exactDays = approx.exactDays;
    completedMonths = approx.completedMonths;
    completedYears = approx.completedYears;
    isEstimated = true;
    uncertainty = approx.uncertainty;
  }

  const ageGroup = classifyAgeGroup(exactDays, completedYears);
  const def = AGE_GROUP_DEFINITIONS[ageGroup];
  const pregnancyOverlay = buildPregnancyOverlay(input, ageGroup);

  return {
    patientId: input.patientId,
    sex: input.sex,
    dateOfBirth: cleanDob,
    exactDays,
    completedMonths,
    completedYears,
    ageGroup,
    ageGroupDisplayName: def.displayName,
    ageRangeLabel: def.ageRangeLabel,
    isEstimated,
    uncertainty,
    pregnancyOverlay,
    resolvedAtUtc,
  };
}
