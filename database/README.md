# SwasthSetu — Database Infrastructure (Phases A–H Complete in `database/`)

Standalone PostgreSQL / Supabase database layer for SwasthSetu. Designed to integrate cleanly with a future Node.js + Express backend without coupling to frontend mock code.

> **Safety & Privacy Notice:**
> - All seed data in `database/seeds/` is 100% synthetic and fictional. Never seed production with demo data.
> - No clinical risk thresholds are invented in SQL or TypeScript validators; `risk_rule_sets` stores versioned, stakeholder-approved rule definitions.
> - `database/` covers **Phases A–H** (Schema, RLS Security, Data Layer & Workflows, Offline Sync Engine, Redis Adapter & Background Jobs, Backup/Restore, Load Test Plan, and Operations/Deployment Docs).
> - Express HTTP endpoints (`apps/backend/`) are intentionally not wired yet so you can connect backend logic cleanly next.

---

## Directory Structure

```text
database/
├── .env.example                           # Server-only DB, Redis & restore drill env placeholders
├── README.md                              # Setup, migration, seed, backup & test guide
├── data-layer/                            # Standalone @swasthsetu/data-layer TypeScript package
│   ├── package.json
│   ├── tsconfig.json
│   ├── src/
│   │   ├── cache/                         # Optional RedisCacheService with fail-open fallback
│   │   ├── config/                        # Env config loader & validation
│   │   ├── connection/                    # Conservative pg Pool manager + RLS transaction wrapper
│   │   ├── contracts/                     # Versioned /api/v1 DTOs & ActorContext
│   │   ├── errors/                        # Typed AppError hierarchy & SQLSTATE sanitizer
│   │   ├── jobs/                          # PostgreSQL-backed BackgroundJobService (SKIP LOCKED, DLQ)
│   │   ├── observability/                 # DatabaseMetricsCollector & readiness types
│   │   ├── repositories/                  # Auth, Patient, Visit, Referral, Supervisor, Sync, Audit
│   │   ├── services/                      # AuthGuard, ClinicalWorkflow, SupervisorOps, OfflineSync
│   │   └── validation/                    # UUID, UTC, pagination, units, transitions, sync bounds
│   └── tests/                             # Unit tests (no live PostgreSQL or Redis required)
├── docs/                                  # All 12 database architecture & operations deliverables
│   ├── SWASTHSETU_BACKUP_AND_RECOVERY.md
│   ├── SWASTHSETU_DATABASE_ARCHITECTURE.md
│   ├── SWASTHSETU_DATABASE_DEPLOYMENT_GUIDE.md
│   ├── SWASTHSETU_DATABASE_OPERATIONS_RUNBOOK.md
│   ├── SWASTHSETU_DATABASE_SCHEMA.md
│   ├── SWASTHSETU_DATABASE_SECURITY.md
│   ├── SWASTHSETU_DATA_DICTIONARY.md
│   ├── SWASTHSETU_DATA_RETENTION_POLICY.md
│   ├── SWASTHSETU_LOAD_TEST_PLAN.md
│   ├── SWASTHSETU_REDIS_AND_CACHE_STRATEGY.md
│   ├── SWASTHSETU_RLS_POLICY_DOCUMENTATION.md
│   └── SWASTHSETU_SYNC_ENGINE_DESIGN.md
├── migrations/                            # Sequential SQL migrations (0001–0011)
├── scripts/
│   ├── validate-migrations.mjs            # Static SQL, table, RLS & SECURITY DEFINER checker
│   ├── backup-postgres.ps1 / .sh          # Custom-format pg_dump + SHA-256 verification
│   ├── restore-postgres.ps1 / .sh         # Non-prod guarded pg_restore + checksum check
│   └── load-test-pgbench.sql              # Synthetic pgbench workload
├── seeds/
│   └── 001_synthetic_dev_seed.sql         # Deterministic fictional dev seed
└── tests/
    ├── 001_schema_verification.sql        # Schema, constraints, triggers (rolled back)
    ├── 002_rls_authorization_tests.sql    # Cross-PHC/village/org isolation & RLS tests (rolled back)
    └── 003_sync_and_workflow_tests.sql    # Sync idempotency, corrections & task history (rolled back)
```

---

## Verification & Execution Commands

### 1. Static Validation & TypeScript Unit Tests (No live DB required)

```bash
node database/scripts/validate-migrations.mjs
cd database/data-layer
npm install
npm run typecheck
npm run build
npm test
```

### 2. Apply Migrations & Run SQL Suites (Local Dev/Test PostgreSQL Only)

```bash
for f in database/migrations/*.sql; do
  psql "$DATABASE_DIRECT_URL" -v ON_ERROR_STOP=1 -f "$f"
done

psql "$DATABASE_DIRECT_URL" -v ON_ERROR_STOP=1 -f database/seeds/001_synthetic_dev_seed.sql
psql "$DATABASE_DIRECT_URL" -v ON_ERROR_STOP=1 -f database/tests/001_schema_verification.sql
psql "$DATABASE_DIRECT_URL" -v ON_ERROR_STOP=1 -f database/tests/002_rls_authorization_tests.sql
psql "$DATABASE_DIRECT_URL" -v ON_ERROR_STOP=1 -f database/tests/003_sync_and_workflow_tests.sql
```
