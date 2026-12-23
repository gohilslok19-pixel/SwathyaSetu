# SwasthSetu — Database & Security Architecture Report (Phase 3 / Phase 15)

## 1. Central Database Architecture

- **Engine & Host:** PostgreSQL on Supabase (`ap-south-1` transaction pooler `:6543` for app runtime, direct `:5432` for migrations/admin).
- **Schema Scale Verified:** **18 sequential SQL migrations** (`0001`–`0018`) and **67 public tables** validated via `node database/scripts/validate-migrations.mjs`.
- **Shared Data Access:** Both Web and Android API traffic flows through `@swasthsetu/data-layer` (`database/data-layer`), ensuring identical SQL queries, transaction semantics, error mapping, and `withAuthorizedTransaction(actor)` RLS context propagation.

---

## 2. Schema, Integrity & Priority Alert Guarantees

- **Offline Idempotency & Partial Sync:** `OfflineSyncService` wraps each sync item in PostgreSQL `SAVEPOINT` blocks inside a single transaction, recording batch/item states (`PENDING`, `PROCESSING`, `ACCEPTED`, `REJECTED`, `CONFLICT`) and deduplicating repeated `clientEventUuid` submissions without duplicating patient identities.
- **Clinical Rule Governance Tables:** Stores versioned rules, clinical review status (`DRAFT`, `REFERENCE_ONLY`, `NEEDS_CLINICAL_REVIEW`, `APPROVED`, `ACTIVE`), SHA-256 integrity metadata, and preserves the exact `rule_version` attached to historical `risk_evaluations`.
- **Transactional Priority Alert Outbox:** RED/ORANGE evaluations atomically persist into `priority_alert_outbox` inside the same database transaction (`bypassed_ai_pipeline = true`), guaranteeing zero alert loss even if Redis or the Python AI analyzer is unavailable.
- **Append-Only Audit Trails:** Clinical history (`health_visits`), referral transitions (`referral_status_history`), access events, and system audit records (`audit_events`, `login_events`) preserve tamper-resistant event trails.

---

## 3. Row Level Security (RLS) & Access Isolation

- **Least-Privilege Runtime Role:** Connection transactions switch to `swasthsetu_app` (`DB_USE_RLS_ROLE=true`) with session-local context variables setting actor ID, role, PHC IDs, and village IDs.
- **ENABLE + FORCE RLS:** Enforced across clinical, patient, household, referral, sync, and operational tables (`validate-migrations.mjs` passed across all 18 migrations).
- **Authentication Helper:** `auth_get_password_hash(UUID)` uses `SECURITY DEFINER` with `REVOKE ALL FROM PUBLIC` and `GRANT EXECUTE TO swasthsetu_app` so login verification never grants general table bypass.
- **Role-Boundary Verified Behavior:**
  - ASHA workers only write/sync for assigned villages.
  - Doctors only read/manage patients and referrals within assigned PHC/villages.
  - Supervisors access aggregate village KPIs, ASHA coverage, tasks, and de-identified priority alerts (receiving `patientId = undefined` and `alertReasons = []` on `/api/v1/alerts/priority`, and `0` patient results on global search).

---

## 4. Connection Pool & Cloudflare Hyperdrive Readiness

- **Measured Pool Configuration (`database/.env` & `databaseConfig.ts`):**
  - `DB_POOL_MAX=25`, `DB_POOL_MIN=2`
  - `DB_CONNECT_TIMEOUT_MS=15000`
  - `DB_IDLE_TIMEOUT_MS=60000`
  - `DB_STATEMENT_TIMEOUT_MS=20000`
- **Measured Concurrency Health:** Under `1,050` simultaneous HTTP requests against Supabase (`run-concurrent-load-test.mjs`), active backend pool stayed bounded (`totalCount: 3, idleCount: 2, waitingCount: 0`, `dbLatencyDuringBurstMs: 151`, `pgStat numbackends: 12`) with `0` connection errors.
- **Hyperdrive Compatibility Note:** `@swasthsetu/data-layer` uses a long-lived `pg.Pool` suitable for Node.js/container runtimes. If `app/backend` is later ported to stateless Cloudflare Workers, `PgPoolManager` must bind a short-lived `pg.Client` or request-scoped pool initialized from `env.HYPERDRIVE.connectionString` inside each Worker fetch lifecycle rather than holding module-global sockets across isolates.
- **TLS & Backup Warning:** Current local dev uses `DB_SSL_REJECT_UNAUTHORIZED=false` for Supabase pooler compatibility; staging/production must supply a verified CA (`DB_SSL_CA_PATH` + `DB_SSL_REJECT_UNAUTHORIZED=true`) and complete an isolated `pg_dump` / `psql` restore drill using `RESTORE_TEST_DATABASE_URL`.
