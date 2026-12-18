import assert from "node:assert/strict";
import test from "node:test";
import { loadDatabaseConfig } from "../src/config/databaseConfig";
import {
  AuthorizationError,
  ConfigurationError,
  ConflictError,
  DatabaseUnavailableError,
  ValidationError,
  mapPgErrorToAppError,
} from "../src/errors/databaseErrors";

test("loadDatabaseConfig validates required URL without leaking credentials", () => {
  assert.throws(() => loadDatabaseConfig({}), ConfigurationError);
  assert.throws(
    () => loadDatabaseConfig({ DATABASE_URL: "mysql://user:secret@host/db" }),
    ConfigurationError
  );

  const cfg = loadDatabaseConfig({
    DATABASE_URL: "postgresql://postgres:localpass@localhost:5432/swasthsetu_dev",
    APP_ENV: "production",
    DB_POOL_MAX: "12",
  });

  assert.equal(cfg.appEnv, "production");
  assert.equal(cfg.poolMax, 12);
  assert.equal(cfg.sslEnabled, true);
  assert.equal(cfg.sslRejectUnauthorized, true);
  assert.equal(cfg.useRlsAppRole, true);

  const devSupabaseCfg = loadDatabaseConfig({
    DATABASE_URL: "postgresql://postgres:localpass@localhost:6543/postgres",
    APP_ENV: "development",
    DB_SSL: "true",
    DB_SSL_REJECT_UNAUTHORIZED: "false",
  });
  assert.equal(devSupabaseCfg.sslEnabled, true);
  assert.equal(devSupabaseCfg.sslRejectUnauthorized, false);

  assert.throws(
    () =>
      loadDatabaseConfig({
        DATABASE_URL: "postgresql://postgres:localpass@localhost:6543/postgres",
        DB_SSL_CA_PATH: "./does-not-exist-ca.crt",
      }),
    ConfigurationError
  );
});

test("mapPgErrorToAppError maps SQLSTATE codes safely without exposing SQL internals", () => {
  const uniqueErr = mapPgErrorToAppError({ code: "23505", message: "raw table constraint" }, "corr-1");
  assert.ok(uniqueErr instanceof ConflictError);
  assert.equal(uniqueErr.httpStatus, 409);
  assert.equal(uniqueErr.message.includes("raw table constraint"), false);

  const rlsErr = mapPgErrorToAppError({ code: "42501" }, "corr-2");
  assert.ok(rlsErr instanceof AuthorizationError);
  assert.equal(rlsErr.httpStatus, 403);

  const immutableErr = mapPgErrorToAppError({ code: "23001" }, "corr-3");
  assert.ok(immutableErr instanceof ConflictError);

  const fkErr = mapPgErrorToAppError({ code: "23503" }, "corr-4");
  assert.ok(fkErr instanceof ValidationError);

  const timeoutErr = mapPgErrorToAppError({ code: "57014" }, "corr-5");
  assert.ok(timeoutErr instanceof DatabaseUnavailableError);
  assert.equal(timeoutErr.retryable, true);
});
