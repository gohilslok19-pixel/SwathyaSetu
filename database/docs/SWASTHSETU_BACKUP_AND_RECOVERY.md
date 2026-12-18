# SwasthSetu — Backup and Recovery Strategy (Phase G)

## 1. Backup Architecture

1. **Managed Hosting Backups:** Production Supabase plans with PITR / automated daily snapshots provide baseline infrastructure recovery, **but must not be assumed on Free tiers**.
2. **Scheduled Logical PostgreSQL Exports:**
   - Use [backup-postgres.ps1](file:///c:/Users/Slok%20Nilesh%20Gohil/OneDrive/Desktop/Projects/Intership/SwathyaSetu/database/scripts/backup-postgres.ps1) or [backup-postgres.sh](file:///c:/Users/Slok%20Nilesh%20Gohil/OneDrive/Desktop/Projects/Intership/SwathyaSetu/database/scripts/backup-postgres.sh).
   - Generates custom-format `pg_dump` archives (`--format=custom --no-owner --no-privileges`), verifies archive readability via `pg_restore --list`, and writes a `.sha256` integrity checksum.
3. **Encrypted Offsite Storage:** Backups must be stored in an isolated, encrypted, non-public backup bucket/vault—never in the same publicly readable bucket as app files and never committed to Git.

---

## 2. Recovery Objectives (Goals, Not Guarantees)

| Metric | Target Goal (Requires Verified Testing) | Notes |
| --- | --- | --- |
| **RPO (Recovery Point Objective)** | <= 24 hours (daily logical export) or <= 1 hour with managed PITR | Verified only after PITR/export cadence is configured |
| **RTO (Recovery Time Objective)** | <= 2 hours for isolated DB restore + migration verification | Depends on database size and operator runbook drills |

---

## 3. Restore & Verification Procedure

1. Provision an **isolated non-production database** (`RESTORE_TEST_DATABASE_URL`).
2. Run [restore-postgres.ps1](file:///c:/Users/Slok%20Nilesh%20Gohil/OneDrive/Desktop/Projects/Intership/SwathyaSetu/database/scripts/restore-postgres.ps1) (refuses to run if `APP_ENV=production`).
3. Verify SHA-256 checksum passes automatically before `pg_restore` executes.
4. Run `database/tests/001_schema_verification.sql` and `002_rls_authorization_tests.sql` against the restored test DB.
5. **Production Readiness Rule:** Disaster recovery must **not** be marked complete until an actual restore drill has been executed and verified.
