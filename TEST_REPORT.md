# SwasthSetu — Automated Test & Verification Report

**Report Date:** 2026-12-18  
**Verification Policy:** Only commands executed after final code edits with directly observed passing outputs are reported below.

---

## 1. Execution Summary

| Component / Package | Verification Command | Result | Passed / Total |
| :--- | :--- | :--- | :--- |
| **Database Migration Validator** | `node database/scripts/validate-migrations.mjs` | **PASS** | 15 migrations, 67 tables validated |
| **PostgreSQL Data Layer & Redis** | `npm --prefix database/data-layer run test` | **PASS** | **17 / 17** tests (`0` failed, `0` skipped) |
| **Shared Clinical Rule Engine** | `npm --prefix app/rule-engine run typecheck && lint && validate:clinical && test` | **PASS** | **20 / 20** tests + **19** draft rules audited |
| **Unified Express Backend (`app/backend` & `website/backend`)** | `npm --prefix app/backend run typecheck && build && test` | **PASS** | **10 / 10** tests (`0` failed, `0` skipped) |
| **Next.js Web Portals (Offline Production Build + Unit Suite)** | `npm --prefix website/frontend run typecheck && lint && test && build` | **PASS** | **17 / 17** tests + **32 routes** built offline |
| **Python FastAPI AI Analyzer & Report Maker** | `py -m unittest discover -s website/ai-analyzer/tests -v` | **PASS** | **6 / 6** tests (`0` failed, `0` skipped) |
| **Android Mobile App (`app/frontend`, `android-36`)** | `.\app\frontend\gradlew.bat -p app/frontend testDebugUnitTest lintDebug assembleDebug --no-build-cache --no-daemon` | **PASS** | **10 / 10** JUnit tests, `0` lint errors, debug APK (`20.34 MB`) built |
| **Live End-to-End Doctor & Supervisor Workflows** | `node database/scripts/verify-live-portal-workflows.mjs` (`:3000` → `:4000` → Supabase + Redis + `:8001`) | **PASS** | **32 / 32** live HTTP/DB/AI/RBAC checks |

**Total Automated Unit & Integration Tests Observed Passing:** **80 / 80** (`17` data-layer + `20` rule-engine + `10` backend + `17` web + `6` AI analyzer + `10` Android JUnit), plus **32 / 32** live end-to-end HTTP workflow assertions against running servers and live Supabase PostgreSQL.

---

## 2. Observed Verification Details

### A. `database/` & `@swasthsetu/data-layer` (17 / 17 Passed + Migration Validator)
- Verified 15 sequential PostgreSQL migrations (`0001`–`0015`), 67 public tables, and Phase B RLS / `SECURITY DEFINER` policies.
- Verified `PostgresVisitRepository` idempotent deduplication on `clientEventUuid` and atomic `priority_alert_outbox` persistence on `RED` / `ORANGE` triage evaluations.
- Verified `OfflineSyncService` PostgreSQL `SAVEPOINT` partial batch handling, device registration validation, and unauthorized village rejection.
- Verified `ClinicalWorkflowService`, `SupervisorOpsService`, `RespRedisDriver`, `RedisCacheService` fail-open degradation, `BackgroundJobService`, SQLSTATE error sanitization, and domain input validators.

### B. `app/rule-engine` (20 / 20 Passed + 19-Rule Clinical Audit)
- Verified exact age-in-days resolution across all 9 age groups (`NEWBORN` through `OLDER_ADULT`), approximate-age uncertainty flags, maternal/postpartum overlays, and blocking of manual age-group overrides.
- Verified typed unit validation, original vs repeat vitals preservation, blocking of numeric activity compensation, and Aadhaar identifier rejection.
- Verified complete Part 12 scenarios (`1–25`) and clinical safety invariants (single danger sign `RED` override, pediatric BP non-adult fallback, pregnancy >=140/90 escalation, historical rule-version retention, checksum tamper detection, and fail-closed `PRODUCTION_CLINICAL` rejection when rules remain unapproved).
- Executed `npm --prefix app/rule-engine run validate:clinical` confirming `19` rules (`17` `REFERENCE_ONLY`, `2` `NEEDS_CLINICAL_REVIEW`), zero premature approvals, and exact SHA-256 parity with `app/frontend/shared/age-screening-rules.v1.json`.

### C. `app/backend` & `website/backend` (10 / 10 Passed)
- Verified `/health` and `/ready` probes, HTTP-only cookie Web auth + logout revocation, Android bearer auth, and server-side RBAC ignoring client role claims.
- Verified Doctor triage queues, cross-PHC blocks (`403`), `/api/v1/alerts/priority` reconnect catch-up (with Supervisor PII stripping), rule governance endpoints, `/api/v1/portal/*` summary/mutation endpoints, Redis dashboard caching, role-isolated global search, and `/api/v1/sync/batches`.

### D. `website/frontend` (17 / 17 Tests Passed, 32 Routes Built Offline)
- Removed external Google Fonts build dependency from [layout.tsx](file:///C:/Users/Slok%20Nilesh%20Gohil/OneDrive/Desktop/Projects/Intership/SwathyaSetu/website/frontend/src/app/layout.tsx) and [globals.css](file:///C:/Users/Slok%20Nilesh%20Gohil/OneDrive/Desktop/Projects/Intership/SwathyaSetu/website/frontend/src/app/globals.css).
- Verified `next build` compiles all **32 routes** completely inside a network-isolated environment with zero external font fetches.
- Verified all 17 RBAC, session token, `HttpPortalService`, triage, patient detail, outbreak confirmation, search isolation, and Supervisor operation tests.

### E. `website/ai-analyzer` (6 / 6 Passed)
- Verified `/health` declares `determinesPatientRisk: false`.
- Verified strict PII key/pattern rejection (`422`), `<5` small-cell suppression, missing-denominator attack-rate suppression, Markdown executive report generation (`POST /api/v1/ai/generate-report`), deterministic fallback on missing key or timeout, and diagnostic phrase sanitization.

### F. `app/frontend` Android (`10 / 10` JUnit Tests, `lintDebug`, `assembleDebug`)
- Resolved SDK platform `android-36` (`compileSdk = 36`, `targetSdk = 36`) and fixed LF/property escaping in `app/frontend/local.properties`.
- Verified `SwasthSetuCoreTest` (`7 / 7`) and `SwasthyaSetuBrandingTest` (`3 / 3`), `lintDebug` (`0` errors), and `assembleDebug` (`app-debug.apk`, `21,331,448` bytes).

### G. Live Full-Stack Integration (`database/scripts/verify-live-portal-workflows.mjs`, 32 / 32 Passed)
- Executed against running `website/frontend` (`:3000`, `NEXT_PUBLIC_DATA_MODE=api`), `app/backend` (`:4000`), `website/ai-analyzer` (`:8001`), Supabase PostgreSQL, and Upstash Redis:
  - Doctor login (`doctor@swasthsetu.demo`), overview KPIs, triage queue, Maternal & Child watchlist, patient detail, referrals, doctor advice creation + readback, outbreak insights, cluster analysis, report generation, global search, audit feed, and `403` isolation against Supervisor routes.
  - Supervisor login (`supervisor@swasthsetu.demo`), overview KPIs, village summaries & detail, ASHA worker roster, doctor village assignments create/list, response tasks create + status transition + list, escalation threshold update, advisory broadcast create/list, aggregate report generation, global search (`0` leaked `PATIENT` records), audit feed, and `403` isolation against Doctor routes.
