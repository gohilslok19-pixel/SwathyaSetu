# SwasthSetu — Data Dictionary (Key Tables & Privacy Classifications)

## Sensitivity Classifications
- **HIGH_PII_HEALTH:** Patient identity + health readings (restricted to authorized clinical/field scope; never sent to Gemini).
- **OPERATIONAL:** Worker/village/assignment metadata (accessible to authorized Supervisors and scoped Doctors).
- **AGGREGATE_DEIDENTIFIED:** Counts and suppressed summaries (safe for supervisor analytics and Phase 6 AI gateway validation).
- **SECURITY_AUDIT:** Append-only accountability logs (no raw passwords, tokens, or sensitive payloads).

---

## Core Entity Highlights

| Table | Key Columns | Classification | Integrity Rules |
| --- | --- | --- | --- |
| `users` | `id`, `auth_user_id`, `username`, `email`, `status` | `OPERATIONAL` | Unique `username`/`email`; soft deactivation via `status` + `deactivated_at` |
| `household_members` | `id`, `household_id`, `village_id`, `full_name`, `date_of_birth`, `approx_age_years`, `gender`, `duplicate_of_member_id` | `HIGH_PII_HEALTH` | Requires DOB or age (`0–130`); zero Aadhaar/government ID columns |
| `health_visits` | `id`, `client_event_uuid`, `patient_id`, `village_id`, `asha_worker_id`, `recorded_at`, `server_received_at`, `origin_mode`, `sync_batch_id`, `supersedes_visit_id` | `HIGH_PII_HEALTH` | Append-only (`DELETE` blocked); unique `client_event_uuid` prevents sync duplicates |
| `visit_vitals` | `id`, `visit_id`, `measurement_type`, `numeric_value`, `unit`, `measured_at`, `source`, `validation_status` | `HIGH_PII_HEALTH` | Exact `NUMERIC(10, 2)` precision; constrained units |
| `risk_rule_sets` | `id`, `version`, `clinical_reviewer`, `approved_at`, `rules_checksum`, `rule_config` | `OPERATIONAL` | Versioned JSON rule definitions approved by clinical stakeholders |
| `risk_evaluations` | `id`, `visit_id`, `rule_set_id`, `rule_version`, `risk_category`, `evaluation_source`, `review_status` | `HIGH_PII_HEALTH` | Preserves exact rule version and evaluation origin (`LOCAL_DEVICE` vs `SERVER`) |
| `referrals` | `id`, `patient_id`, `visit_id`, `severity`, `assigned_phc_id`, `status`, `version` | `HIGH_PII_HEALTH` | Trigger enforces valid state transitions; optimistic concurrency `version` |
| `individual_doctor_visit_requests` | `id`, `patient_id`, `reason_for_exception`, `cannot_travel_justification`, `urgency`, `status` | `HIGH_PII_HEALTH` | Exceptional workflow requiring explicit non-travel justification |
| `outbreak_analyses` | `id`, `village_id`, `period_start`, `period_end`, `aggregate_case_count`, `population_denominator`, `attack_rate_per_1000`, `is_ai_generated`, `verification_status` | `AGGREGATE_DEIDENTIFIED` | Check constraint blocks `attack_rate_per_1000` when denominator is null |
| `sync_items` | `id`, `batch_id`, `entity_type`, `client_event_uuid`, `status`, `retryable` | `OPERATIONAL` | Unique `(entity_type, client_event_uuid)` guarantees idempotency |
| `audit_events` | `id`, `actor_user_id`, `actor_role`, `action`, `entity_type`, `entity_id`, `safe_metadata`, `created_at` | `SECURITY_AUDIT` | Immutable (`UPDATE` and `DELETE` blocked by trigger) |
