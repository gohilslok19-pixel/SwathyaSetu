import type { NextFunction, Request, Response } from "express";
import { AuthenticationError, type DatabaseMetricsCollector } from "@swasthsetu/data-layer";
import { verifyAccessToken } from "../shared/security";
import type { TokenRevocationStore } from "../modules/auth/auth.service";

export const ACCESS_TOKEN_COOKIE_NAME = "swasthsetu_access_token";

function extractToken(req: Request): string | null {
  const authHeader = req.header("authorization");
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }

  const cookies = req.cookies as Record<string, unknown> | undefined;
  const cookieToken = cookies?.[ACCESS_TOKEN_COOKIE_NAME];
  if (typeof cookieToken === "string" && cookieToken.trim() !== "") {
    return cookieToken.trim();
  }

  return null;
}

/**
 * Verifies bearer JWT or HTTP-only cookie, checks revocation status, and
 * populates req.actor strictly from verified server claims (never client body).
 */
export function createAuthenticateMiddleware(params: {
  jwtSecret: string;
  revocationStore: TokenRevocationStore;
  metrics: DatabaseMetricsCollector;
}) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = extractToken(req);
      if (!token) {
        params.metrics.recordAuthFailure();
        next(new AuthenticationError("Authentication token required.", req.correlationId));
        return;
      }

      const claims = verifyAccessToken(token, params.jwtSecret);
      if (!claims) {
        params.metrics.recordAuthFailure();
        next(new AuthenticationError("Invalid or expired authentication token.", req.correlationId));
        return;
      }

      const revoked = await params.revocationStore.isRevoked(claims.jti);
      if (revoked) {
        params.metrics.recordAuthFailure();
        next(new AuthenticationError("Session has been logged out or revoked.", req.correlationId));
        return;
      }

      req.tokenClaims = claims;
      req.actor = {
        userId: claims.sub,
        roles: claims.roles,
        assignedPhcIds: claims.phcIds,
        assignedVillageIds: claims.villageIds,
        organizationId: claims.organizationId,
        correlationId: req.correlationId,
      };
      next();
    } catch (err) {
      next(err);
    }
  };
}
