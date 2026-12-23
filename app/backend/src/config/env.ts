import { ConfigurationError, type AppEnvironment } from "@swasthsetu/data-layer";

export interface BackendEnvConfig {
  appEnv: AppEnvironment;
  port: number;
  corsOrigins: string[];
  jwtSecret: string;
  jwtTtlSeconds: number;
  enableDevDemoAuth: boolean;
  aiServiceUrl: string;
  rateLimitWindowSeconds: number;
  rateLimitMaxRequests: number;
}

const DEV_ONLY_JWT_SECRET = "swasthsetu-backend-dev-only-jwt-secret-do-not-use-in-prod";

function parseAppEnv(raw: string | undefined): AppEnvironment {
  const normalized = (raw ?? "development").trim().toLowerCase();
  if (
    normalized === "development" ||
    normalized === "test" ||
    normalized === "staging" ||
    normalized === "production"
  ) {
    return normalized;
  }
  throw new ConfigurationError(
    "Invalid APP_ENV: expected development, test, staging, or production."
  );
}

function parseIntBounded(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number,
  name: string
): number {
  if (!raw || raw.trim() === "") return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    throw new ConfigurationError(`Invalid ${name}: expected integer in [${min}, ${max}].`);
  }
  return parsed;
}

/**
 * Loads and validates backend server configuration.
 * Fails closed in staging/production when JWT_SECRET is missing or weak,
 * and prohibits ENABLE_DEV_DEMO_AUTH outside development/test.
 */
export function loadBackendConfig(
  env: Record<string, string | undefined> = process.env
): BackendEnvConfig {
  const appEnv = parseAppEnv(env.APP_ENV ?? env.NODE_ENV);
  const port = parseIntBounded(env.PORT, 4000, 1, 65535, "PORT");
  const jwtTtlSeconds = parseIntBounded(env.JWT_TTL_SECONDS, 28800, 300, 86400, "JWT_TTL_SECONDS");

  const configuredSecret = env.JWT_SECRET?.trim();
  if ((appEnv === "staging" || appEnv === "production") && (!configuredSecret || configuredSecret.length < 32)) {
    throw new ConfigurationError(
      "JWT_SECRET must be at least 32 characters in staging and production."
    );
  }

  const jwtSecret = configuredSecret && configuredSecret.length >= 16
    ? configuredSecret
    : DEV_ONLY_JWT_SECRET;

  const enableDevDemoAuth = env.ENABLE_DEV_DEMO_AUTH === "true";
  if (enableDevDemoAuth && (appEnv === "staging" || appEnv === "production")) {
    throw new ConfigurationError(
      "ENABLE_DEV_DEMO_AUTH cannot be enabled in staging or production."
    );
  }

  const corsOrigins = (env.CORS_ORIGINS ?? "http://localhost:3000")
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  const aiServiceUrl = (env.AI_SERVICE_URL ?? "http://127.0.0.1:8001").trim().replace(/\/+$/, "");

  return {
    appEnv,
    port,
    corsOrigins,
    jwtSecret,
    jwtTtlSeconds,
    enableDevDemoAuth,
    aiServiceUrl,
    rateLimitWindowSeconds: parseIntBounded(
      env.RATE_LIMIT_WINDOW_SECONDS,
      60,
      10,
      3600,
      "RATE_LIMIT_WINDOW_SECONDS"
    ),
    rateLimitMaxRequests: parseIntBounded(
      env.RATE_LIMIT_MAX_REQUESTS,
      1200,
      5,
      10000,
      "RATE_LIMIT_MAX_REQUESTS"
    ),
  };
}
