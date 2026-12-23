# SwasthSetu — Production Readiness Report (Phase 15)

**Final Readiness Status:** **AMBER — Safe for Controlled Staging / Internal Demo Only; NOT Cleared for Public Production**

---

## 1. Executive Verdict

The SwasthSetu platform (Android ASHA offline-first Kotlin app, shared Node.js/Express modular monolith backend, Supabase PostgreSQL database with Row Level Security, clinical screening rule engine, Next.js Doctor & Supervisor dashboards, and Python FastAPI AI analyzer) has **verified end-to-end data connectivity and core reliability** in staging-like local integration tests against live Supabase PostgreSQL and Upstash Redis.

However, SwasthSetu **must remain at AMBER and must NOT be exposed to real patients or public production traffic** until the remaining clinical governance, Android device security/signing, backup verification, and Cloudflare staging/production infrastructure gates listed below are completed and explicitly approved.

---

## 2. Summary of Observed Health & Verification

| Component / Gate | Latest Verified Status | Scope & Notes |
| --- | --- | --- |
| **PostgreSQL Migrations & RLS (`database/`)** | PASS | 18 sequential SQL migrations (`0001`–`0018`), 67 public tables, `ENABLE` + `FORCE` RLS on protected tables, least-privilege `swasthsetu_app` role, `priority_alert_outbox` verified. |
| **Shared Data Layer (`database/data-layer`)** | PASS (`17/17`) | Pool sizing tuned (`DB_POOL_MAX=25`, `DB_POOL_MIN=2`), `SAVEPOINT` offline partial-sync verified, fail-open Redis cache verified. |
| **Unified Backend API (`app/backend` & `website/backend`)** | PASS (`10/10`) | Modular monolith verified; single-flight L1 coalescing on hot endpoints eliminated 1,050-user burst errors (`0%` error rate). |
| **Clinical Rule Engine (`app/rule-engine`)** | PASS (`20/20`) + `validate:clinical` | 19 rules (`17 REFERENCE_ONLY`, `2 NEEDS_CLINICAL_REVIEW`, `DRAFT`), SHA-256 parity `true` with Android bundle; **blocked in `PRODUCTION_CLINICAL` mode until Medical Officer approval**. |
| **Web Portal (`website/frontend`)** | PASS (`18/18` + `33/33` routes built) | Offline-safe local Geist fonts (`woff2`), zero `node:` runtime coupling in pages, live `priority_alert_outbox` notifications polling fixed (`data.items`) and verified (`200`). |
| **Live Doctor & Supervisor Integration** | PASS (`34/34` endpoints + notifications) | Verified against `:3000` -> `:4000` -> Supabase + Redis + `:8001` AI; Supervisor RBAC (`403`) & de-identified search/notifications verified. |
| **AI Analyzer (`website/ai-analyzer`)** | PASS (`6/6`) | De-identification PII gate verified; deterministic aggregate fallback works when Gemini or `:8001` is down. |
| **Load & Outage Resilience** | PASS | `1,050` concurrent requests (`107.1 req/s`, `0` errors), Redis outage fail-open (`200`), AI outage fallback (`200`), interrupted sync SAVEPOINT recovery verified. |
| **Android App (`app/frontend`)** | PARTIAL PASS (`10/10` unit tests + `lintDebug` + `assembleDebug`) | Cleartext HTTP disabled in release manifest (`usesCleartextTraffic="false"`) and scoped to `debug/AndroidManifest.xml`; **device instrumentation tests skipped (`0` ADB devices)** and SQLCipher keystore encryption pending. |
| **Cloudflare Staging/Prod Deployment** | BLOCKED (External) | Next.js portal is OpenNext-ready (`wrangler.example.jsonc` created); Express backend + FastAPI AI need container/Node/ASGI hosting; no `wrangler` CLI or Cloudflare account provisioned. |

---

## 3. Issues Discovered & Fixed During Audit

1. **Web Font Offline Build Failure (`website/frontend`):** Replaced build-time Google Fonts network fetches with locally bundled `woff2` Geist Sans and Mono assets via `next/font/local`.
2. **Pool Exhaustion & Error Spikes Under 1,050-User Concurrency (`database/data-layer`, `app/backend`):** Tuned PostgreSQL pool (`DB_POOL_MAX=25`, `DB_POOL_MIN=2`) and added short-TTL in-memory single-flight coalescing on `GET /portal/triage-queue` and `GET /api/v1/mobile/bootstrap`, cutting burst error rate from `305` errors to `0/1050` (`0%`).
3. **Stale Phase 1 Mock Notifications in Web Portal (`website/frontend/src/lib/liveNotifications.ts`):** Connected Doctor and Supervisor notification feeds to `/api/v1/alerts/priority`, fixed the `data.items` envelope unwrap bug caught during live verification, and verified live outbox alerts render with Supervisor de-identification preserved.
4. **Release Cleartext HTTP Risk on Android (`app/frontend/app/src/main/AndroidManifest.xml` & `src/debug/AndroidManifest.xml`):** Disabled cleartext HTTP in release manifests (`usesCleartextTraffic="false"`) while retaining `true` strictly in `debug` manifest for local emulator/dev server testing.
5. **Cloudflare & Staging Environment Templates Created:** Added `website/frontend/wrangler.example.jsonc`, `app/backend/.env.staging.example`, and `website/frontend/.env.staging.example`.

---

## 4. Mandatory Human Approvals & Remaining Gates Before GREEN

1. **Clinical Rule Approval (Mandatory):** A qualified Medical Officer must review all `19` rules in `app/rule-engine` (`17 REFERENCE_ONLY`, `2 NEEDS_CLINICAL_REVIEW`) before activating any rule set for real patients.
2. **Cloudflare & Hosting Provisioning:** Set up Cloudflare account, authenticate `wrangler`, configure Hyperdrive IDs, provision separate staging & production Supabase projects, and host `app/backend` (Node/Container) and `website/ai-analyzer` (Python ASGI Container).
3. **Android Security & Device QA:** Provision SQLCipher encryption for offline SQLite (`SwasthSetuDbHelper`), configure a release keystore + production HTTPS base URL, and run `connectedDebugAndroidTest` + APK end-to-end checks on a physical Android device/emulator.
4. **Database Operations & CI/CD:** Execute `pg_dump` / `psql` backup-restore drill on `RESTORE_TEST_DATABASE_URL`, enable automated CI/CD workflows (none exist in `.github/` yet), and configure dedicated staging/production alert monitoring.
