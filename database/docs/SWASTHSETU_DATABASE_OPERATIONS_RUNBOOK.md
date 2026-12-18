# SwasthSetu — Database Operations Runbook (Phase G/H)

## 1. Health & Readiness Checks

- **Liveness / Connectivity:** `PgPoolManager.checkDatabaseHealth()` runs `SELECT 1 AS ok` with bounded `query_timeout` and returns `{ status, latencyMs, checkedAtUtc }` with zero secrets or patient data.
- **Readiness:** Combines `checkDatabaseHealth()`, `RedisCacheService.healthCheck()` (degraded Redis does **not** mark core healthcare writes down), and `DatabaseMetricsCollector.snapshot()`.

---

## 2. Common Operational Incidents & Playbooks

### Incident A: High Sync Rejection / Conflict Rate
1. Query `sync_error_events` and `sync_batches` (never log raw clinical notes) filtered by `correlation_id` or `error_category`.
2. If `error_category = 'AUTHORIZATION_ERROR'`, verify `user_village_assignments` and `sync_device_registry.is_active` for the worker.
3. If `sync_conflicts` has `OPEN` duplicate member flags, resolve via controlled clinical/admin review—never auto-merge patient identities.

### Incident B: PostgreSQL Connection Pool Exhaustion / `57014` Timeouts
1. Inspect `pg_stat_activity` for long-running queries or idle-in-transaction sessions.
2. Verify `DB_POOL_MAX` is sized conservatively across backend instances and `DATABASE_URL` uses Supabase transaction pooling while `DATABASE_DIRECT_URL` is used only for migrations.
3. Run `EXPLAIN (ANALYZE, BUFFERS)` on slow triage or coverage queries.

### Incident C: Redis Cache Unavailable
1. Confirm `RedisCacheService` has failed open cleanly (`degraded: true`) and PostgreSQL queries continue serving requests.
2. Flush stale `swasthsetu:user:permissions:*` keys after Redis recovers if role/area assignments changed during the outage.

### Incident D: Background Jobs Stuck in `DEAD_LETTER`
1. Inspect `report_jobs` + `report_job_status` where `current_status = 'DEAD_LETTER'`.
2. Fix the underlying validation/scope error, then reset `current_status = 'QUEUED'`, `attempt_count = 0`, `next_retry_at = NULL` inside a controlled maintenance transaction.
