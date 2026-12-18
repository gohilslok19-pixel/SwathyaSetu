import type { NextFunction, Request, Response } from "express";
import { AppError, mapPgErrorToAppError } from "@swasthsetu/data-layer";
import { RuleEngineError } from "@swasthsetu/rule-engine";
import { sendError } from "../shared/response";

/**
 * Global error handler converting domain/DB/JSON errors into safe ApiErrorEnvelope
 * responses without leaking SQL queries, stack traces, or credentials.
 */
export function errorHandlerMiddleware(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  // Express JSON body syntax error
  if (
    typeof err === "object" &&
    err !== null &&
    "type" in err &&
    (err as { type?: string }).type === "entity.parse.failed"
  ) {
    sendError(req, res, 400, {
      code: "VALIDATION_ERROR",
      message: "Malformed JSON request body.",
      retryable: false,
    });
    return;
  }

  if (err instanceof RuleEngineError) {
    const httpStatus =
      err.code === "GOVERNANCE_AUTHORIZATION_ERROR"
        ? 403
        : err.code === "UNAPPROVED_RULE_SET_ERROR" ||
            err.code === "EXPIRED_RULE_SET_ERROR" ||
            err.code === "STALE_RULE_SET_ERROR"
          ? 409
          : 400;
    sendError(req, res, httpStatus, {
      code: err.code,
      message: err.message,
      retryable: false,
      fieldErrors: Object.keys(err.fieldErrors).length > 0 ? err.fieldErrors : undefined,
    });
    return;
  }

  const appErr = err instanceof AppError ? err : mapPgErrorToAppError(err, req.correlationId);

  sendError(req, res, appErr.httpStatus, {
    code: appErr.code,
    message: appErr.message,
    retryable: appErr.retryable,
    fieldErrors: appErr.fieldErrors,
  });
}
