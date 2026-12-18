import type { Request, Response } from "express";
import {
  normalizePagination,
  type ApiErrorEnvelope,
  type ApiSuccessEnvelope,
  type PaginationParams,
} from "@swasthsetu/data-layer";

export function sendSuccess<T>(
  req: Request,
  res: Response,
  data: T,
  statusCode = 200
): void {
  const envelope: ApiSuccessEnvelope<T> = {
    ok: true,
    data,
    correlationId: req.correlationId,
    timestampUtc: new Date().toISOString(),
  };
  res.status(statusCode).json(envelope);
}

export function sendError(
  req: Request,
  res: Response,
  statusCode: number,
  params: ApiErrorEnvelope["error"]
): void {
  const envelope: ApiErrorEnvelope = {
    ok: false,
    error: params,
    correlationId: req.correlationId,
    timestampUtc: new Date().toISOString(),
  };
  res.status(statusCode).json(envelope);
}

export function parsePaginationQuery(req: Request): PaginationParams {
  const rawPage = typeof req.query.page === "string" ? Number.parseInt(req.query.page, 10) : 1;
  const rawSize =
    typeof req.query.pageSize === "string" ? Number.parseInt(req.query.pageSize, 10) : 20;
  return normalizePagination({ page: rawPage, pageSize: rawSize });
}
