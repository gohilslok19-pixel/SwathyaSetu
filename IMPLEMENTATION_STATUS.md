# SwasthSetu — Implementation Status

This document classifies every SwasthSetu subsystem as of **2026-12-18** based strictly on directly inspected source code, executed commands, and verified tests.

---

## 1. Implemented and Tested (Verified Passing After Final Edits)

| Component / Module | Location | Verification Evidence |
| :--- | :--- | :--- |
| **PostgreSQL Schema & Migrations (`0001`–`0015`)** | [database/migrations/](file:///C:/Users/Slok%20Nilesh%20Gohil/OneDrive/Desktop/Projects/Intership/SwathyaSetu/database/migrations) | `node database/scripts/validate-migrations.mjs` (`15` sequential migrations, `67` tables, strict RLS checks); applied live on Supabase. |
| **PostgreSQL Data Layer & Redis Cache Adapter** | [database/data-layer/](file:///C:/Users/Slok%20Nilesh%20Gohil/OneDrive/Desktop/Projects/Intership/SwathyaSetu/database/data-layer) | `npm --prefix database/data-layer run test` — **17 / 17 passed** (`PostgresVisitRepository`, `priority_alert_outbox`, `OfflineSyncService`, `ClinicalWorkflowService`, `SupervisorOpsService`, `RespRedisDriver`, `RedisCacheService`, `BackgroundJobService`). |
| **Age-Aware, Activity-Aware Rule Engine & Clinical Audit** | [app/rule-engine/](file:///C:/Users/Slok%20Nilesh%20Gohil/OneDrive/Desktop/Projects/Intership/SwathyaSetu/app/rule-engine) | `npm --prefix app/rule-engine run typecheck && lint && validate:clinical && test` — **20 / 20 passed** + **19** draft rules audited against Android shared bundle parity and documented in [CLINICAL_SIGN_OFF_PACKET.md](file:///C:/Users/Slok%20Nilesh%20Gohil/OneDrive/Desktop/Projects/Intership/SwathyaSetu/app/rule-engine/CLINICAL_SIGN_OFF_PACKET.md). |
| **Unified Express Modular Monolith Backend** | [app/backend/](file:///C:/Users/Slok%20Nilesh%20Gohil/OneDrive/Desktop/Projects/Intership/SwathyaSetu/app/backend) & [website/backend/](file:///C:/Users/Slok%20Nilesh%20Gohil/OneDrive/Desktop/Projects/Intership/SwathyaSetu/website/backend) | `npm --prefix app/backend run typecheck && build && test` — **10 / 10 passed** (auth, RBAC, PHC/village scoping, `/api/v1/portal/*`, `/api/v1/alerts/priority`, `/api/v1/rules/*`, `/api/v1/sync/batches`). |
| **Next.js Doctor & Supervisor Web Portals** | [website/frontend/](file:///C:/Users/Slok%20Nilesh%20Gohil/OneDrive/Desktop/Projects/Intership/SwathyaSetu/website/frontend) | `typecheck`, `lint`, `test` (**17 / 17 passed**), and offline `next build` (**32 routes built cleanly** with zero Google Fonts network dependency). Fixed browser `fetch` binding in `HttpPortalService`. |
| **Live Web + API + DB + Redis + AI Workflows** | [verify-live-portal-workflows.mjs](file:///C:/Users/Slok%20Nilesh%20Gohil/OneDrive/Desktop/Projects/Intership/SwathyaSetu/database/scripts/verify-live-portal-workflows.mjs) | **32 / 32 live assertions passed** across Doctor & Supervisor reads/mutations, search scope isolation, AI cluster analysis, report generation, and RBAC boundaries (`:3000` → `:4000` → Supabase + Redis + `:8001`). |
| **Python FastAPI AI Analyzer & Report Maker** | [website/ai-analyzer/](file:///C:/Users/Slok%20Nilesh%20Gohil/OneDrive/Desktop/Projects/Intership/SwathyaSetu/website/ai-analyzer) | `py -m unittest discover -s website/ai-analyzer/tests -v` — **6 / 6 passed** (PII key/regex rejection `422`, `<5` suppression, denominator guard, Markdown report generation, deterministic fallback). |
| **Android Kotlin Offline App & Debug APK** | [app/frontend/](file:///C:/Users/Slok%20Nilesh%20Gohil/OneDrive/Desktop/Projects/Intership/SwathyaSetu/app/frontend) & [app/local-database/](file:///C:/Users/Slok%20Nilesh%20Gohil/OneDrive/Desktop/Projects/Intership/SwathyaSetu/app/local-database) | Android SDK `android-36` resolved; `gradlew.bat testDebugUnitTest lintDebug assembleDebug` passed (**10 / 10 JUnit tests**, `0` lint errors, debug APK built cleanly). |

---

## 2. Implemented but Pending External Sign-Off / Field Testing

| Component / Module | Reason / Missing External Action |
| :--- | :--- |
| **Clinical Reference Rule Thresholds (`ref-v1.0.0-draft`)** | Intentionally kept in `DRAFT` (`17` `REFERENCE_ONLY`, `2` `NEEDS_CLINICAL_REVIEW`) and blocked in `PRODUCTION_CLINICAL` evaluation mode until validated and formally signed off by an authorized Medical Officer using [CLINICAL_SIGN_OFF_PACKET.md](file:///C:/Users/Slok%20Nilesh%20Gohil/OneDrive/Desktop/Projects/Intership/SwathyaSetu/app/rule-engine/CLINICAL_SIGN_OFF_PACKET.md). |
| **Database Load & Restore Drills (`10,000 ASHA × 20 visits/day`)** | `database/scripts/load-test-pgbench.sql`, `LOAD_TEST_PLAN.md`, and backup/restore scripts are in place, pending execution against isolated staging hardware and live backup restore verification. |
| **Interactive Browser DOM & Physical Device Field QA** | All Next.js SSR pages and live `/api/portal/*` endpoints are verified `HTTP 200`, and debug APK built cleanly; interactive Chrome DevTools verification requires enabling `chrome://inspect/#remote-debugging`, and instrumented device testing awaits installation on physical/emulator Android targets. |
