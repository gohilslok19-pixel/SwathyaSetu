# `@swasthsetu/rule-engine`

Age-aware, pregnancy-aware, and activity-aware deterministic clinical screening rule engine for SwasthSetu.

> **Clinical Scope Notice:** SwasthSetu is a screening and referral-support tool, **not** a diagnostic or prescription system. All clinical thresholds in `rules/reference-screening-rules.v1.json` are marked `REFERENCE_ONLY` or `NEEDS_CLINICAL_REVIEW` and cannot evaluate live patient records until reviewed and activated by an authorized Medical Officer.

## Current Status: Phases A–D Implemented

- **Phase A (Models, Age Resolver & Governance):** Exact DOB/approx age classification across 9 age groups + maternal overlay (`PREGNANT` / `POSTPARTUM`), typed `ActivityContext`, unit conversion/mismatch guards, SHA-256 checksums, and role-restricted governance (`DRAFT`..`DISABLED`, `REFERENCE_ONLY`/`NEEDS_CLINICAL_REVIEW` production blocks).
- **Phase B (Deterministic Evaluator & Explanation Engine):** Emergency danger-sign overrides (`RED`), age-stratified & maternal clinical rules (`GREEN | AMBER | ORANGE | RED`), combined-parameter checks, post-activity BP repeat preservation without mathematical adjustment, and template-based explanations.
- **Phase C (Full Stack Integration):**
  - PostgreSQL migration `database/migrations/0014_rule_engine_phase_c.sql` + `@swasthsetu/data-layer` updates (`visit_activity_contexts`, `clinical_rule_versions`, `clinical_rules`, `clinical_approvals`, `HEIGHT` vital, repeat-reading tracking, `screening_risk_level`).
  - Express API module `apps/backend/src/modules/rules/` (`/api/v1/rules/active`, `/evaluate`, `/approve`, `/activate`) + `/api/v1/mobile/bootstrap` bundle freshness.
  - Android Kotlin `AgeAwareRiskEngine.kt` + `SwasthSetuDbHelper.kt` (`DB_VERSION = 2` with `rule_bundles` and `evaluation_audit_log`) + `age-screening-rules.v1.json`.
  - Web UI `ScreeningRiskBadge`, Doctor `/doctor/rule-evidence`, and Supervisor `AggregateRiskSummaryCard`.
- **Phase D (Tests, Docs & Clinical Review Workflow):**
  - Complete Part 12 25-scenario matrix (`tests/part12FullMatrix.test.ts`), backend/DB integration (`apps/backend/tests/phaseDIntegration.test.ts`), [RULE_ENGINE_ARCHITECTURE.md](./RULE_ENGINE_ARCHITECTURE.md), and [CLINICAL_REVIEW_WORKFLOW.md](./CLINICAL_REVIEW_WORKFLOW.md).

## Verification Commands

```bash
npm --prefix packages/rule-engine run typecheck
npm --prefix packages/rule-engine run lint
npm --prefix packages/rule-engine run build
npm --prefix packages/rule-engine test
```

## Clinical Activation Status & Limitations
- Reference rules in `rules/reference-screening-rules.v1.json` remain unactivated (`DRAFT` / `REFERENCE_ONLY` / `NEEDS_CLINICAL_REVIEW`) until reviewed and signed off by an authorized Medical Officer per [CLINICAL_REVIEW_WORKFLOW.md](./CLINICAL_REVIEW_WORKFLOW.md).
- Missing external clinical tables (paediatric BP age/sex/height percentiles, 5–17y & adult respiratory ranges, age-specific pulse references, exact pregnancy BP cut-offs) remain gated (`"Paediatric BP requires clinician interpretation."`).
- Android Gradle unit tests (`testing_app`) require Android SDK Platform `android-36` installed locally (`ANDROID_HOME`).
