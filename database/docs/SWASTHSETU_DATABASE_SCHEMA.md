# SwasthSetu — Database Schema Reference (Phase A)

## Migration Inventory

| Migration | Domain | Key Tables |
| --- | --- | --- |
| `0001_extensions_and_enums.sql` | Foundation | `schema_migrations`, `set_updated_at_utc()`, domain ENUMs |
| `0002_org_and_access.sql` | Organization & Access (1–13) | `organizations`, `phcs`, `villages`, `users`, `roles`, `permissions`, `role_permissions`, `user_role_assignments`, `user_phc_assignments`, `user_village_assignments`, `asha_worker_profiles`, `doctor_profiles`, `supervisor_profiles` |
| `0003_households_and_patients.sql` | Households & Patients (14–19) | `households`, `household_members`, `patient_categories`, `patient_category_assignments`, `patient_consents`, `patient_record_access_events` |
| `0004_visits_and_risk.sql` | Screening & Risk (20–27) | `health_visits`, `visit_vitals`, `visit_symptoms`, `visit_screening_categories`, `visit_notes`, `risk_rule_sets`, `risk_evaluations`, `risk_evaluation_reasons` |
| `0005_referrals_and_clinical.sql` | Referrals & Clinical (28–36) | `referrals`, `referral_status_history`, `doctor_notes`, `doctor_advice`, `follow_ups`, `follow_up_history`, `individual_doctor_visit_requests`, `doctor_village_assignments`, `doctor_camp_assignments` |
| `0006_supervisor_ops_and_analytics.sql` | Operations & Analytics (37–50) | `response_tasks`, `response_task_history`, `village_coverage_targets`, `village_coverage_snapshots`, `advisories`, `advisory_targets`, `advisory_delivery_status`, `notifications`, `notification_delivery_status`, `outbreak_analyses`, `outbreak_analysis_signals`, `village_aggregate_reports`, `report_jobs`, `report_job_status` |
| `0007_sync_and_audit.sql` | Sync & Audit (51–61) | `sync_device_registry`, `sync_batches`, `sync_items`, `sync_conflicts`, `sync_error_events`, `audit_events`, `security_events`, `login_events`, `access_denied_events`, `data_export_events`, `retention_jobs` |
| `0008_indexes_and_integrity.sql` | Performance & Guards | Composite/access indexes, append-only triggers, referral transition trigger |

---

## Referral Status State Machine

Enforced at the database layer by `enforce_referral_status_transition()`:

- `NEW` → `REVIEWED`, `REFERRED`, `CANCELLED`
- `REVIEWED` → `REFERRED`, `TREATED`, `NEEDS_FOLLOW_UP`, `CANCELLED`
- `REFERRED` → `TREATED`, `NEEDS_FOLLOW_UP`, `CANCELLED`
- `NEEDS_FOLLOW_UP` → `REVIEWED`, `REFERRED`, `TREATED`, `CANCELLED`
- `TREATED` → `CLOSED`, `NEEDS_FOLLOW_UP`
- `CANCELLED` → `CLOSED`
- `CLOSED` → terminal state

---

## Key Access-Pattern Indexes

- `idx_referrals_triage_queue`: `(assigned_phc_id, status, severity, created_at DESC)` for PHC Doctor triage sorting.
- `idx_health_visits_patient_recorded` & `idx_health_visits_village_recorded`: Fast chronological patient history and village screening counts.
- `idx_risk_evaluations_village_level_time`: Supports village-level risk summaries without full table scans.
- `idx_sync_items_batch_status` & `UNIQUE (entity_type, client_event_uuid)`: Guarantees idempotent offline batch processing.
- `idx_audit_events_entity` & `idx_audit_events_actor_time`: Fast compliance and audit lookups.
