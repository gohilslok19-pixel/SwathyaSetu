import type { NextFunction, Request, Response } from "express";
import type { RedisCacheService } from "@swasthsetu/data-layer";
import { sendError } from "../shared/response";

interface MemoryWindow {
  count: number;
  resetAtMs: number;
}

/**
 * Rate limiter backed by RedisCacheService when available, with a bounded
 * per-process memory fallback so core screening/sync traffic stays protected.
 */
export function createRateLimiter(params: {
  cache: RedisCacheService;
  windowSeconds: number;
  maxRequests: number;
  keyPrefix?: string;
}) {
  const memoryBuckets = new Map<string, MemoryWindow>();
  const prefix = params.keyPrefix ?? "rl:api";

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const clientIp = req.ip || "unknown";
    const bucketKey = `${prefix}:${clientIp}`;

    const redisResult = await params.cache.incrementRateLimit(
      bucketKey,
      params.windowSeconds,
      params.maxRequests
    );

    if (!redisResult.degraded) {
      if (!redisResult.allowed) {
        sendError(req, res, 429, {
          code: "RATE_LIMIT_EXCEEDED",
          message: "Too many requests. Please slow down and retry shortly.",
          retryable: true,
        });
        return;
      }
      next();
      return;
    }

    // In-memory fallback when Redis is unconfigured or degraded
    const now = Date.now();
    const existing = memoryBuckets.get(bucketKey);
    if (!existing || existing.resetAtMs <= now) {
      if (memoryBuckets.size > 5000) {
        memoryBuckets.clear();
      }
      memoryBuckets.set(bucketKey, {
        count: 1,
        resetAtMs: now + params.windowSeconds * 1000,
      });
      next();
      return;
    }

    existing.count += 1;
    if (existing.count > params.maxRequests) {
      sendError(req, res, 429, {
        code: "RATE_LIMIT_EXCEEDED",
        message: "Too many requests. Please slow down and retry shortly.",
        retryable: true,
      });
      return;
    }

    next();
  };
}
