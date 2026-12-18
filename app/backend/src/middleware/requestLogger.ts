import type { NextFunction, Request, Response } from "express";

/**
 * Structured request logger.
 * Strictly omits headers, Authorization tokens, cookies, request bodies, and PII.
 */
export function requestLoggerMiddleware(req: Request, res: Response, next: NextFunction): void {
  const startedAt = Date.now();

  res.on("finish", () => {
    const logRecord = {
      level: res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info",
      event: "http_request",
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      durationMs: Date.now() - startedAt,
      correlationId: req.correlationId,
      actorUserId: req.actor?.userId ?? null,
    };

    if (process.env.APP_ENV !== "test" && process.env.NODE_ENV !== "test") {
      process.stdout.write(`${JSON.stringify(logRecord)}\n`);
    }
  });

  next();
}
