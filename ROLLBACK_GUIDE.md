# SwasthSetu — Rollback Guide (Phase 14 / Phase 15)

## 1. Web Portal Rollback (Cloudflare Workers)
1. List recent Worker deployments:
   `npx wrangler deployments list --env production`
2. Roll back immediately to the last known good version:
   `npx wrangler rollback --env production`
3. Verify `/login` and `/api/auth/session` return expected responses without 500s.

## 2. Express Backend & AI Analyzer Rollback (`app/backend` & `website/ai-analyzer`)
1. Revert the backend container image/release to the previous Git tag/build artifact.
2. Confirm `GET /health` and `GET /ready` return HTTP `200` and `1,050`-style burst health holds.
3. If `website/ai-analyzer` has an incident, keep `app/backend` running: its built-in deterministic fallback (`AnalyticsBridgeService`) serves analytics/reports safely (`HTTP 200`) while RED/ORANGE clinical alerts continue writing to PostgreSQL (`priority_alert_outbox`).

## 3. Database Rollback & Recovery Policy
> **Zero Destructive Migrations Rule:** Never drop clinical tables (`health_visits`, `risk_evaluations`, `priority_alert_outbox`, `audit_events`) in production to roll back an application release.

1. **Application-First Rollback:** Roll back backend/web containers before touching database schema where forward-compatible additive migrations (`0001`–`0018`) were used.
2. **Pre-Migration Backup:** Always capture a logical snapshot with `pg_dump` (and verify Supabase PITR timestamp) immediately before running any new SQL migration.
3. **Full Restore Procedure:** Follow `database/docs/SWASTHSETU_BACKUP_AND_RECOVERY.md` (`backup-postgres.ps1` / `restore-postgres.ps1`), restore into an isolated target first (`RESTORE_TEST_DATABASE_URL`), validate row counts and `validate-migrations.mjs`, then repoint traffic.

## 4. Clinical Rule Engine Rollback
1. Never overwrite or delete historical `risk_evaluations` when rolling back clinical rules.
2. In the rule governance workflow (`POST /api/v1/rules/activate`), re-activate the previous `APPROVED` `rule_version`. Historical screening visits retain the exact `rule_version` under which they were originally evaluated.
3. Offline Android clients automatically detect version drift via `/api/v1/mobile/bootstrap` / `/api/v1/rules/bootstrap` and surface stale-rule warnings until refreshed.

## 5. Android App Rollback
- Because APK installs cannot silently downgrade `versionCode` on Android devices, issue an urgent patch release with an incremented `versionCode` containing the reverted code or hotfix, and preserve all pending SQLite sync rows across app upgrades (`onUpgrade` non-destructive schema policy in `SwasthSetuDbHelper`).
