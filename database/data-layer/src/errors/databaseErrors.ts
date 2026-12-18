export type AppErrorCode =
  | "CONFIGURATION_ERROR"
  | "VALIDATION_ERROR"
  | "AUTHENTICATION_ERROR"
  | "AUTHORIZATION_ERROR"
  | "NOT_FOUND"
  | "CONFLICT_ERROR"
  | "IMMUTABLE_RECORD"
  | "DATABASE_UNAVAILABLE"
  | "INTERNAL_ERROR";

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly httpStatus: number;
  readonly retryable: boolean;
  readonly correlationId?: string;
  readonly fieldErrors?: Record<string, string>;

  constructor(params: {
    code: AppErrorCode;
    message: string;
    httpStatus: number;
    retryable?: boolean;
    correlationId?: string;
    fieldErrors?: Record<string, string>;
    cause?: unknown;
  }) {
    super(params.message, params.cause ? { cause: params.cause } : undefined);
    this.name = new.target.name;
    this.code = params.code;
    this.httpStatus = params.httpStatus;
    this.retryable = params.retryable ?? false;
    this.correlationId = params.correlationId;
    this.fieldErrors = params.fieldErrors;
  }
}

export class ConfigurationError extends AppError {
  constructor(message: string) {
    super({ code: "CONFIGURATION_ERROR", message, httpStatus: 500, retryable: false });
  }
}

export class ValidationError extends AppError {
  constructor(
    message: string,
    fieldErrors?: Record<string, string>,
    correlationId?: string
  ) {
    super({
      code: "VALIDATION_ERROR",
      message,
      httpStatus: 400,
      retryable: false,
      fieldErrors,
      correlationId,
    });
  }
}

export class AuthenticationError extends AppError {
  constructor(message = "Authentication required.", correlationId?: string) {
    super({
      code: "AUTHENTICATION_ERROR",
      message,
      httpStatus: 401,
      retryable: false,
      correlationId,
    });
  }
}

export class AuthorizationError extends AppError {
  constructor(
    message = "You are not authorized to perform this operation.",
    correlationId?: string
  ) {
    super({
      code: "AUTHORIZATION_ERROR",
      message,
      httpStatus: 403,
      retryable: false,
      correlationId,
    });
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Requested resource was not found.", correlationId?: string) {
    super({
      code: "NOT_FOUND",
      message,
      httpStatus: 404,
      retryable: false,
      correlationId,
    });
  }
}

export class ConflictError extends AppError {
  constructor(message: string, correlationId?: string) {
    super({
      code: "CONFLICT_ERROR",
      message,
      httpStatus: 409,
      retryable: false,
      correlationId,
    });
  }
}

export class DatabaseUnavailableError extends AppError {
  constructor(
    message = "Database service is temporarily unavailable.",
    correlationId?: string,
    cause?: unknown
  ) {
    super({
      code: "DATABASE_UNAVAILABLE",
      message,
      httpStatus: 503,
      retryable: true,
      correlationId,
      cause,
    });
  }
}

interface PgLikeError {
  code?: string;
  message?: string;
}

/**
 * Translates PostgreSQL SQLSTATE errors into safe application errors without
 * leaking raw SQL queries, schema names, or connection details.
 */
export function mapPgErrorToAppError(error: unknown, correlationId?: string): AppError {
  if (error instanceof AppError) {
    return error;
  }

  const pgErr = (typeof error === "object" && error !== null ? error : {}) as PgLikeError;
  const sqlState = typeof pgErr.code === "string" ? pgErr.code : "";

  switch (sqlState) {
    case "23505":
      return new ConflictError("A matching record already exists.", correlationId);
    case "23503":
      return new ValidationError(
        "Referenced organization, village, patient, or visit record does not exist.",
        undefined,
        correlationId
      );
    case "23514":
    case "22P02":
    case "23502":
      return new ValidationError(
        "Submitted values violate required schema or domain constraints.",
        undefined,
        correlationId
      );
    case "23001":
      return new ConflictError(
        "Historical health visits and audit records are immutable and cannot be deleted or overwritten.",
        correlationId
      );
    case "42501":
      return new AuthorizationError(
        "Database security policy denied access to this resource.",
        correlationId
      );
    case "57014":
    case "53300":
    case "08000":
    case "08001":
    case "08003":
    case "08004":
    case "08006":
      return new DatabaseUnavailableError(
        "Database request timed out or connection was interrupted. Please retry.",
        correlationId,
        error
      );
    default:
      return new AppError({
        code: "INTERNAL_ERROR",
        message: "An unexpected data-layer error occurred.",
        httpStatus: 500,
        retryable: false,
        correlationId,
        cause: error,
      });
  }
}
