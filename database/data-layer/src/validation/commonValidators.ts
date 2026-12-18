import { ValidationError } from "../errors/databaseErrors";
import type { PaginationParams } from "../contracts/common";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

export function assertUuid(value: unknown, fieldName: string): string {
  if (!isValidUuid(value)) {
    throw new ValidationError(`Invalid UUID for ${fieldName}.`, {
      [fieldName]: "Expected a valid UUID.",
    });
  }
  return value.trim().toLowerCase();
}

export function assertIsoUtcTimestamp(value: unknown, fieldName: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new ValidationError(`Missing timestamp for ${fieldName}.`, {
      [fieldName]: "Expected an ISO-8601 UTC timestamp.",
    });
  }
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) {
    throw new ValidationError(`Invalid timestamp for ${fieldName}.`, {
      [fieldName]: "Expected a valid ISO-8601 timestamp.",
    });
  }
  return new Date(parsed).toISOString();
}

export function assertNonEmptyString(
  value: unknown,
  fieldName: string,
  maxLength = 500
): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new ValidationError(`${fieldName} is required.`, {
      [fieldName]: "Must be a non-empty string.",
    });
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    throw new ValidationError(`${fieldName} exceeds maximum length of ${maxLength}.`, {
      [fieldName]: `Maximum length is ${maxLength} characters.`,
    });
  }
  return trimmed;
}

/**
 * Enforces bounded pagination so APIs never return unbounded table dumps.
 */
export function normalizePagination(input?: Partial<PaginationParams>): PaginationParams {
  const rawPage = input?.page ?? 1;
  const rawSize = input?.pageSize ?? 20;

  if (!Number.isInteger(rawPage) || rawPage < 1) {
    throw new ValidationError("Invalid page number.", {
      page: "Must be a positive integer.",
    });
  }

  if (!Number.isInteger(rawSize) || rawSize < 1 || rawSize > 100) {
    throw new ValidationError("Invalid pageSize.", {
      pageSize: "Must be an integer between 1 and 100.",
    });
  }

  return { page: rawPage, pageSize: rawSize };
}
