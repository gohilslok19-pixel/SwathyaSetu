import fs from "node:fs";
import { ConfigurationError } from "../errors/databaseErrors";

export type AppEnvironment = "development" | "test" | "staging" | "production";

export interface DatabaseConfig {
  connectionString: string;
  directConnectionString?: string;
  appEnv: AppEnvironment;
  poolMax: number;
  poolMin: number;
  connectionTimeoutMillis: number;
  idleTimeoutMillis: number;
  statementTimeoutMs: number;
  sslEnabled: boolean;
  sslRejectUnauthorized: boolean;
  sslCa?: string;
  /** Enforces `SET LOCAL ROLE swasthsetu_app` inside authorized transactions */
  useRlsAppRole: boolean;
}

function parsePositiveInt(
  rawValue: string | undefined,
  defaultValue: number,
  min: number,
  max: number,
  name: string
): number {
  if (!rawValue || rawValue.trim() === "") {
    return defaultValue;
  }
  const parsed = Number.parseInt(rawValue, 10);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    throw new ConfigurationError(
      `Invalid ${name}: expected integer between ${min} and ${max}.`
    );
  }
  return parsed;
}

function parseAppEnv(rawValue: string | undefined): AppEnvironment {
  const normalized = (rawValue ?? "development").trim().toLowerCase();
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

/**
 * Loads and validates PostgreSQL connection pool configuration from environment variables.
 * Never logs or echoes database credentials or connection strings.
 */
export function loadDatabaseConfig(
  env: Record<string, string | undefined> = process.env
): DatabaseConfig {
  const connectionString = env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new ConfigurationError(
      "Missing required environment variable DATABASE_URL."
    );
  }

  if (
    !connectionString.startsWith("postgres://") &&
    !connectionString.startsWith("postgresql://")
  ) {
    throw new ConfigurationError(
      "Invalid DATABASE_URL scheme: expected postgres:// or postgresql://."
    );
  }

  const appEnv = parseAppEnv(env.APP_ENV ?? env.NODE_ENV);
  const poolMax = parsePositiveInt(env.DB_POOL_MAX, 25, 1, 50, "DB_POOL_MAX");
  const poolMin = parsePositiveInt(env.DB_POOL_MIN, 2, 0, poolMax, "DB_POOL_MIN");
  const connectionTimeoutMillis = parsePositiveInt(
    env.DB_CONNECT_TIMEOUT_MS,
    15000,
    500,
    30000,
    "DB_CONNECT_TIMEOUT_MS"
  );
  const idleTimeoutMillis = parsePositiveInt(
    env.DB_IDLE_TIMEOUT_MS,
    60000,
    1000,
    300000,
    "DB_IDLE_TIMEOUT_MS"
  );
  const statementTimeoutMs = parsePositiveInt(
    env.DB_STATEMENT_TIMEOUT_MS,
    20000,
    500,
    60000,
    "DB_STATEMENT_TIMEOUT_MS"
  );

  const sslEnabled =
    env.DB_SSL === "true" ||
    (env.DB_SSL !== "false" && (appEnv === "staging" || appEnv === "production"));

  const sslRejectUnauthorized = env.DB_SSL_REJECT_UNAUTHORIZED !== "false";
  const sslCaPath = env.DB_SSL_CA_PATH?.trim();
  let sslCa: string | undefined;
  if (sslCaPath) {
    try {
      sslCa = fs.readFileSync(sslCaPath, "utf8");
    } catch (error) {
      throw new ConfigurationError(
        `Unable to read DB_SSL_CA_PATH certificate file: ${
          error instanceof Error ? error.message : "unknown error"
        }`
      );
    }
  }

  const useRlsAppRole = env.DB_USE_RLS_ROLE !== "false";

  return {
    connectionString,
    directConnectionString: env.DATABASE_DIRECT_URL?.trim() || undefined,
    appEnv,
    poolMax,
    poolMin,
    connectionTimeoutMillis,
    idleTimeoutMillis,
    statementTimeoutMs,
    sslEnabled,
    sslRejectUnauthorized,
    sslCa,
    useRlsAppRole,
  };
}
