# SwasthSetu — Complete Test Results Report (Phase 11 / Phase 15)

Every count and result below comes directly from actual tool execution during this audit. Skipped, missing, and external-blocked suites are stated explicitly.

---

## 1. Automated Unit, Build, Static Analysis & Schema Suites (Latest Runs)

| Suite / Command | Result | Exact Observed Metrics |
| --- | --- | --- |
| `node database/scripts/validate-migrations.mjs` | **PASS** | `18` sequential migrations (`0001`–`0018`), `67` public tables, Phase B RLS/SECURITY DEFINER policies validated. |
| `npm --prefix database/data-layer test` | **PASS** | **17 / 17** passed (`0` failed, `0` skipped, `4236.5ms`). |
| `npm --prefix app/backend test` | **PASS** | **10 / 10** passed (`0` failed, `0` skipped, `7965.0ms`). |
| `npm --prefix app/rule-engine run typecheck && lint && validate:clinical && test` | **PASS** | `typecheck` & `lint` clean; `validate:clinical`: `19` rules (`DRAFT`, `17 REFERENCE_ONLY`, `2 NEEDS_CLINICAL_REVIEW`, SHA-256 `52968ccd67f14a1d7ad09a37910d30795293bf766284af6d2dd3bbf9c584eb07`, `androidSharedParity: true`); **20 / 20** tests passed (`2883.8ms`). |
| `npm --prefix website/frontend run typecheck && lint && test && build` | **PASS** | `typecheck` & `lint` clean; **18 / 18** tests passed (`5364.2ms`); `next build` compiled **33 / 33** routes + Middleware (`34.6 kB`) cleanly using bundled local `woff2` fonts. |
| `py -m unittest discover -s website/ai-analyzer/tests -v` | **PASS** | **6 / 6** passed (`0.233s`) covering privacy PII rejection, small-cell suppression, missing denominator guard, Gemini timeout fallback, stripped diagnostic language, and Markdown report generation. |
| `gradlew.bat -p app/frontend :app:testDebugUnitTest :app:lintDebug :app:assembleDebug --rerun-tasks --offline` | **PASS** | `BUILD SUCCESSFUL in 5m 44s`; `SwasthSetuCoreTest` (**7 / 7**), `SwasthyaSetuBrandingTest` (**3 / 3**) -> **10 / 10** unit tests passed (`0` failed, `0` skipped, `0` errors); `lintDebug` passed; debug APK assembled (`21,331,452` bytes). |

---

## 2. Live End-to-End Integration, Concurrency & Fault-Tolerance Suites

| Verification Run | Result | Exact Measured Output |
| --- | --- | --- |
| **Live Web + Notifications Check** (`:3000` -> `:4000` -> Supabase + Redis + `:8001` + `verify-live-portal-workflows.mjs`) | **PASS** | `/api/auth/notifications`: Doctor `HTTP 200` (`10` live `priority_alert_outbox` alerts); Supervisor `HTTP 200` (`10` de-identified village alerts, `0` patient leaks). Workflow script: **34 / 34** checks passed (`ALL REAL DOCTOR & SUPERVISOR WORKFLOW CHECKS PASSED!`). |
| **Measured Burst Load Test** (`database/scripts/run-concurrent-load-test.mjs` after pool + L1 coalescing fix) | **PASS** | **1,050 / 1,050** `HTTP 200` (**0%** error rate, `0` errors), throughput **`107.1 req/s`**, `9805 ms` total wall time; latency `min 1068ms`, `p50 8741ms`, `avg 7425ms`, `p95 9505ms`, `p99 9775ms`, `max 9787ms`; `poolDuringBurst: { totalCount: 3, idleCount: 2, waitingCount: 0 }`, `dbLatencyDuringBurstMs: 151`, `pgStat numbackends: 12`. |
| **Outage & Interrupted Mobile Sync Recovery** (`database/scripts/verify-outage-and-sync-recovery.mjs`) | **PASS** | Redis outage: `/ready` -> `200` (`ready: true, cache: "down"`), `/doctor/overview` -> `200`. AI outage (`:8099`): cluster + report fallback -> `200`, live recovery (`:8001`) -> `200`. Interrupted sync: initial batch `acceptedCount: 3, rejectedCount: 1` (SAVEPOINT partial success); duplicate batch replay -> `200` idempotent zero duplication; corrected retry -> `acceptedCount: 2, rejectedCount: 0`. |

---

## 3. Skipped / Blocked Tests (Not Claimed Passing)

1. **Android Instrumentation / Compose UI (`connectedDebugAndroidTest`):** **NOT EXECUTED** (`preDebugAndroidTestBuild` built unit test targets only; `adb devices` showed `0` connected emulators/physical Android devices).
2. **Automated Browser E2E UI Rendering (`Chrome / DevTools`):** **BLOCKED** by local headless browser `DevToolsActivePort` / host sandbox constraint; API/SSR HTML and `/api/portal/*` + `/api/auth/*` BFF endpoints were verified via Node live HTTP integration scripts instead.
3. **Cloudflare Staging Smoke Tests (`wrangler deploy`):** **BLOCKED** by missing Cloudflare account / `wrangler` CLI on host.
4. **Database Restore Drill (`pg_dump` / `psql` to `RESTORE_TEST_DATABASE_URL`):** **NOT EXECUTED** yet against a separate test database instance.
