import { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import type { BackendEnvConfig } from "../../config/env";
import { ACCESS_TOKEN_COOKIE_NAME } from "../../middleware/authenticate";
import { sendSuccess } from "../../shared/response";
import type { AuthService } from "./auth.service";

interface LoginRequestBody {
  identifier?: unknown;
  password?: unknown;
  surface?: unknown;
}

export function createAuthRouter(deps: {
  config: BackendEnvConfig;
  authService: AuthService;
  authenticate: (req: Request, res: Response, next: NextFunction) => Promise<void>;
}): Router {
  const router = Router();

  /**
   * Common login endpoint for Web (Doctor/Supervisor) and Mobile (ASHA).
   * Strictly ignores any client-supplied role, PHC, or village fields.
   */
  router.post("/login", async (req, res, next) => {
    try {
      const body = (req.body ?? {}) as LoginRequestBody;
      const identifier = typeof body.identifier === "string" ? body.identifier : "";
      const password = typeof body.password === "string" ? body.password : "";
      const surface = body.surface === "ANDROID" ? "ANDROID" : "WEB";

      const result = await deps.authService.login({
        identifier,
        password,
        surface,
        correlationId: req.correlationId,
      });

      if (surface === "WEB") {
        res.cookie(ACCESS_TOKEN_COOKIE_NAME, result.token, {
          httpOnly: true,
          sameSite: "lax",
          secure: deps.config.appEnv === "production" || deps.config.appEnv === "staging",
          path: "/",
          maxAge: result.expiresInSeconds * 1000,
        });
      }

      sendSuccess(req, res, {
        accessToken: surface === "ANDROID" ? result.token : undefined,
        expiresInSeconds: result.expiresInSeconds,
        user: result.user,
      });
    } catch (err) {
      next(err);
    }
  });

  router.post("/logout", deps.authenticate, async (req, res, next) => {
    try {
      const claims = req.tokenClaims!;
      await deps.authService.logout({
        userId: claims.sub,
        jti: claims.jti,
        expEpochSeconds: claims.exp,
        surface: claims.surface,
        correlationId: req.correlationId,
      });

      res.clearCookie(ACCESS_TOKEN_COOKIE_NAME, { path: "/" });
      sendSuccess(req, res, { loggedOut: true });
    } catch (err) {
      next(err);
    }
  });

  router.get("/me", deps.authenticate, (req, res) => {
    sendSuccess(req, res, {
      actor: req.actor,
    });
  });

  return router;
}
