# SwasthSetu — Database Deployment Guide & Readiness Checklist (Phase H)

## 1. Environment Separation

- **Local Development:** Local PostgreSQL or isolated Supabase dev project; synthetic seed `001_synthetic_dev_seed.sql` permitted.
- **Testing / CI:** Ephemeral PostgreSQL database running migrations `0001`–`0011` and SQL suites `001`–`003`.
- **Staging / Preview:** Dedicated Supabase project; no production patient data; TLS enabled (`DB_SSL=true`).
- **Production:** Dedicated Supabase project with managed secrets, least-privilege `swasthsetu_app` credentials, and **never** seeded with `001_synthetic_dev_seed.sql`.

---

## 2. Deployment Steps

1. Run static validation:
   ```bash
   node database/scripts/validate-migrations.mjs
   ```
2. Apply migrations `0001` through `0011` sequentially using `DATABASE_DIRECT_URL` (never transaction-pooled port for DDL):
   ```bash
   for f in database/migrations/*.sql; do
     psql "$DATABASE_DIRECT_URL" -v ON_ERROR_STOP=1 -f "$f"
   done
   ```
3. Verify `schema_migrations` contains `0001` through `0011`.
4. Provision the `swasthsetu_app` database login role/password in your secret manager (do not commit credentials) and configure `DATABASE_URL` with least privilege.
5. Configure `APP_ENV=production`, `DB_SSL=true`, `DB_USE_RLS_ROLE=true`, conservative `DB_POOL_MAX`, and `DB_STATEMENT_TIMEOUT_MS`.
6. Run `database/data-layer` build & unit tests (`npm run typecheck && npm run build && npm test`).

---

## 3. Production Readiness Checklist (Phase H)

> **Honest Status Warning:** Code and documentation are prepared inside `database/`, **but production readiness cannot be claimed until every live runtime check below is executed and recorded as passing.**

- [ ] Static migration & RLS check executed (`validate-migrations.mjs`)
- [ ] Live PostgreSQL migrations `0001`–`0011` applied cleanly
- [ ] SQL verification suites `001`, `002`, and `003` passed on isolated test DB
- [ ] `@swasthsetu/data-layer` `npm run typecheck`, `build`, `test`, and `npm audit` passed
- [ ] Backup and isolated restore drill verified (`backup-postgres` + `restore-postgres`)
- [ ] Synthetic load test executed and measured metrics recorded in `SWASTHSETU_LOAD_TEST_PLAN.md`
- [ ] Clinical stakeholders approved `risk_rule_sets` thresholds (no placeholder rule set in prod)
- [ ] Legal/privacy review completed for consent, retention durations, and Supabase region/BAA/terms
