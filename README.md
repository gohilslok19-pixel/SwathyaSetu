# SwasthSetu — Rural Healthcare Screening & Coordination Platform

SwasthSetu is an offline-first rural community healthcare **screening, early-risk triage, and care-coordination** platform built for ASHA field workers, PHC Medical Officers (Doctors), and Block Supervisors.

> **Important Scope Notice:** SwasthSetu is a screening and referral-support platform — **not a diagnostic system**. It does not independently diagnose medical conditions or prescribe treatments. All clinical rule thresholds ship in `DRAFT` / `REFERENCE_ONLY` status and require qualified Medical Officer review before live clinical activation.

---

## Organized Workspace Architecture

### `app/` (ASHA Mobile Application Stack)
- **[app/frontend/](file:///C:/Users/Slok%20Nilesh%20Gohil/OneDrive/Desktop/Projects/Intership/SwathyaSetu/app/frontend)** — Kotlin / Jetpack Compose Android offline-first application with local `AgeAwareRiskEngine.kt`, `SwasthSetuDbHelper.kt`, and `/api/v1/*` backend sync transport (`SyncEngine.kt`).
- **[app/backend/](file:///C:/Users/Slok%20Nilesh%20Gohil/OneDrive/Desktop/Projects/Intership/SwathyaSetu/app/backend)** — Node.js + Express + TypeScript modular monolith (`/api/v1/*`) serving Mobile Auth, Bootstrap, Idempotent Batch Sync, Priority Alert Outbox (`/api/v1/alerts/priority`), Clinical Rule Governance, Web Portal APIs, and AI Bridge. Connects to Supabase PostgreSQL (`database/.env`), Upstash Redis TLS (`RespRedisDriver`), and Python AI Analyzer.
- **[app/rule-engine/](file:///C:/Users/Slok%20Nilesh%20Gohil/OneDrive/Desktop/Projects/Intership/SwathyaSetu/app/rule-engine)** — Shared deterministic, age-in-days & activity/heat-aware screening triage engine (`GREEN | AMBER | ORANGE | RED`) with SHA-256 governance checksums and template explanations.
- **[app/local-database/](file:///C:/Users/Slok%20Nilesh%20Gohil/OneDrive/Desktop/Projects/Intership/SwathyaSetu/app/local-database)** — Canonical SQLite offline schema reference ([sqlite-schema.sql](file:///C:/Users/Slok%20Nilesh%20Gohil/OneDrive/Desktop/Projects/Intership/SwathyaSetu/app/local-database/sqlite-schema.sql)) and link to the runtime SQLite helper inside `app/frontend/`.
- **[app/design/](file:///C:/Users/Slok%20Nilesh%20Gohil/OneDrive/Desktop/Projects/Intership/SwathyaSetu/app/design)** — Stitch mobile screen reference designs.

### `website/` (Doctor & Supervisor Web Platform Stack)
- **[website/frontend/](file:///C:/Users/Slok%20Nilesh%20Gohil/OneDrive/Desktop/Projects/Intership/SwathyaSetu/website/frontend)** — Next.js 15 + React 19 + TypeScript + Tailwind CSS Doctor & Supervisor portals, role-scoped global search, BFF proxy (`/api/portal/*`), and AI cluster/report actions.
- **[website/backend/](file:///C:/Users/Slok%20Nilesh%20Gohil/OneDrive/Desktop/Projects/Intership/SwathyaSetu/website/backend)** — Thin Website Backend entrypoint delegating cleanly to the shared modular monolith (`app/backend/`) without duplicating business logic or RBAC boundaries.
- **[website/ai-analyzer/](file:///C:/Users/Slok%20Nilesh%20Gohil/OneDrive/Desktop/Projects/Intership/SwathyaSetu/website/ai-analyzer)** — Python 3.14 + FastAPI aggregate-only AI Cluster Analyzer (`/api/v1/ai/analyze-cluster`) and Executive Report Maker (`/api/v1/ai/generate-report`) with strict PII allowlist/denylist validation, `<5` small-cell suppression, and non-blocking Gemini fallback.
- **[website/design/](file:///C:/Users/Slok%20Nilesh%20Gohil/OneDrive/Desktop/Projects/Intership/SwathyaSetu/website/design)** — Doctor & Supervisor UI design references.

### `database/` & `docs/` (Shared Authoritative Infrastructure)
- **[database/](file:///C:/Users/Slok%20Nilesh%20Gohil/OneDrive/Desktop/Projects/Intership/SwathyaSetu/database)** — Supabase PostgreSQL migrations (`0001`–`0015`, 67 tables, strict RLS, `priority_alert_outbox`), `@swasthsetu/data-layer`, `RespRedisDriver` (`rediss://`), backup/restore scripts, and live verification tools.

---

## Quick Verification Commands

```powershell
# 1. Database migration structure check
node database/scripts/validate-migrations.mjs

# 2. App rule engine & clinical governance audit
npm --prefix app/rule-engine run typecheck; if ($LASTEXITCODE -eq 0) { npm --prefix app/rule-engine run lint }; if ($LASTEXITCODE -eq 0) { npm --prefix app/rule-engine run validate:clinical }; if ($LASTEXITCODE -eq 0) { npm --prefix app/rule-engine run test }

# 3. Database data-layer + Redis driver
npm --prefix database/data-layer run typecheck; if ($LASTEXITCODE -eq 0) { npm --prefix database/data-layer run build }; if ($LASTEXITCODE -eq 0) { npm --prefix database/data-layer run test }

# 4. Unified backend (App + Website API)
npm --prefix app/backend run typecheck; if ($LASTEXITCODE -eq 0) { npm --prefix app/backend run build }; if ($LASTEXITCODE -eq 0) { npm --prefix app/backend run test }
npm --prefix website/backend test

# 5. Website frontend (reproducible offline production build)
npm --prefix website/frontend run typecheck; if ($LASTEXITCODE -eq 0) { npm --prefix website/frontend run lint }; if ($LASTEXITCODE -eq 0) { npm --prefix website/frontend run test }; if ($LASTEXITCODE -eq 0) { npm --prefix website/frontend run build }

# 6. Website Python FastAPI AI analyzer & report maker
py -m unittest discover -s website/ai-analyzer/tests -v

# 7. Android app unit tests, lint, and debug APK
Push-Location app/frontend; .\gradlew.bat testDebugUnitTest lintDebug assembleDebug --no-daemon; Pop-Location

# 8. Live full-stack Doctor & Supervisor API workflow check (with :3000, :4000, :8001 running)
node database/scripts/verify-live-portal-workflows.mjs
```
