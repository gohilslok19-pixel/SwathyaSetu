export type RuleEngineErrorCode =
  | "VALIDATION_ERROR"
  | "AGE_RESOLUTION_ERROR"
  | "MANUAL_AGE_GROUP_FORBIDDEN"
  | "UNIT_MISMATCH_ERROR"
  | "GOVERNANCE_AUTHORIZATION_ERROR"
  | "UNAPPROVED_RULE_SET_ERROR"
  | "EXPIRED_RULE_SET_ERROR"
  | "STALE_RULE_SET_ERROR"
  | "INVALID_RULE_DEFINITION_ERROR";

/**
 * Structured deterministic error thrown by the SwasthSetu rule engine.
 */
export class RuleEngineError extends Error {
  readonly code: RuleEngineErrorCode;
  readonly fieldErrors: Record<string, string>;

  constructor(
    code: RuleEngineErrorCode,
    message: string,
    fieldErrors: Record<string, string> = {}
  ) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export class RuleValidationError extends RuleEngineError {
  constructor(message: string, fieldErrors: Record<string, string> = {}) {
    super("VALIDATION_ERROR", message, fieldErrors);
  }
}

export class ManualAgeGroupError extends RuleEngineError {
  constructor(
    message = "Age group must be resolved automatically from DOB or age; manual selection is forbidden."
  ) {
    super("MANUAL_AGE_GROUP_FORBIDDEN", message, {
      ageGroup: "Automatic resolution required; remove manual ageGroup.",
    });
  }
}

export class UnitMismatchError extends RuleEngineError {
  constructor(message: string, fieldErrors: Record<string, string> = {}) {
    super("UNIT_MISMATCH_ERROR", message, fieldErrors);
  }
}

export class RuleGovernanceError extends RuleEngineError {
  constructor(
    code: Extract<
      RuleEngineErrorCode,
      | "GOVERNANCE_AUTHORIZATION_ERROR"
      | "UNAPPROVED_RULE_SET_ERROR"
      | "EXPIRED_RULE_SET_ERROR"
      | "STALE_RULE_SET_ERROR"
      | "INVALID_RULE_DEFINITION_ERROR"
    >,
    message: string,
    fieldErrors: Record<string, string> = {}
  ) {
    super(code, message, fieldErrors);
  }
}
