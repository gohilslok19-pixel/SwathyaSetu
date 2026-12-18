import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";

/**
 * Propagates or generates a safe X-Correlation-Id header for tracing requests
 * across backend modules, database audit events, and mobile sync batches.
 */
export function correlationIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const incoming = req.header("x-correlation-id")?.trim();
  const safeId =
    incoming && /^[a-zA-Z0-9._-]{8,128}$/.test(incoming) ? incoming : crypto.randomUUID();
  req.correlationId = safeId;
  res.setHeader("X-Correlation-Id", safeId);
  next();
}
