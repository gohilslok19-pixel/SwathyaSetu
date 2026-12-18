# SwasthSetu Rule Engine — Architecture & Integration Guide

## 1. End-to-End Deterministic Flow

```mermaid
flowchart LR
  A["Screening Visit Input\n(DOB/Age, Vitals, Symptoms, ActivityContext)"] --> B["Age Resolver\n(9 groups + Maternal Overlay)"]
  B --> C["Input & Unit Validator\n(Original + Repeat Preserved)"]
  C --> D["Rule Governance Gate\n(APPROVED / ACTIVE + Effective Dates + SHA-256)"]
  D --> E["Deterministic Evaluator\n(Emergency Overrides, Age Rules, Combined Rules, Heat/Activity)"]
  E --> F["Template Explanation Engine\n(GREEN / AMBER / ORANGE / RED + Reasons + Next Action)"]
  F --> G1["Android Offline SQLite\n(visits + evaluation_audit_log + rule_bundles)"]
  F --> G2["Express Backend /api/v1/rules/*\n& PostgreSQL Migration 0014"]
  G2 --> G3["Doctor & Supervisor Dashboards\n(Evidence Card & De-identified Aggregates)"]
```

## 2. Core Design Guarantees

1. **Zero Autonomous Diagnosis or Prescription:** Every rule result emits screening triage (`GREEN`, `AMBER`, `ORANGE`, `RED`) with non-diagnostic next steps and clinician disclaimers.
2. **Highest-Risk-Wins (No Abnormal-Parameter Counting Scores):** A single emergency danger sign always evaluates to `RED`.
3. **Never Compensate Mathematically for Exertion:** Post-activity elevated BP preserves original readings, recommends shaded 5+ minute rest + repeat measurement when safe, and never relaxes fever (`>= 38.0 degC`) for outdoor work.
4. **Strict Separation of Child vs Adult Rules:** Children and adolescents (`5–17 years`) never fall back to adult `140/90` BP or under-5 respiratory thresholds; absent percentile tables return `"Paediatric BP requires clinician interpretation."`
5. **AI Isolation:** Gemini (`FastAPI` reporting service) has zero access to the risk-calculation path and cannot alter deterministic triage classifications.

## 3. Cross-Layer Storage Mapping

- **Shared TypeScript Package (`packages/rule-engine/`):** Authoritative age resolver, schema governance, evaluator, and template explainer.
- **PostgreSQL (`database/migrations/0014_rule_engine_phase_c.sql`):**
  - `household_members` (`height_cm`, `age_estimated`, `age_uncertainty_days`, `pregnancy_status`, `gestation_weeks`, `postpartum_until`)
  - `visit_vitals` (`HEIGHT` support, `is_repeat_measurement`, `supersedes_vital_id`, `measurement_context`)
  - `visit_activity_contexts` (RLS-enforced activity & heat context)
  - `clinical_rule_versions`, `clinical_rules`, `clinical_approvals` (RLS-enforced governance restricted to `DOCTOR` / `SYSTEM_ADMIN` writes)
  - `risk_evaluations` (`screening_risk_level`, `age_group`, `explanation_payload`)
- **Backend (`apps/backend/src/modules/rules/`):** `/api/v1/rules/active`, `/api/v1/rules/evaluate`, `/api/v1/rules/approve`, `/api/v1/rules/activate`, plus `/api/v1/mobile/bootstrap` freshness check.
- **Android Offline (`testing_app/`):** `AgeAwareRiskEngine.kt`, `SwasthSetuDbHelper.kt` (`DB_VERSION = 2` with `rule_bundles` + `evaluation_audit_log`), and `age-screening-rules.v1.json`.
- **Web (`apps/web/`):** `ScreeningRiskBadge`, `/doctor/rule-evidence` (`ScreeningEvidenceCard`), and `/supervisor` de-identified `AggregateRiskSummaryCard`.
