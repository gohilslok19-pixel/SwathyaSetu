# SwasthSetu — Data Retention and Lifecycle Policy (Phase G/H)

> **Policy Governance Notice:** Legal and clinical retention periods are **not invented** in code. All retention durations below are configurable placeholders (`retention_jobs.retention_days`) that remain in **`dry_run = true`** mode until `policy_approved = true` is formally signed off by qualified legal and public-health stakeholders.

---

## 1. Domain Retention Classification

| Data Domain | Tables | Lifecycle Behavior | Approval Status |
| --- | --- | --- | --- |
| **Screening Visits & Vitals** | `health_visits`, `visit_vitals`, `visit_symptoms`, `risk_evaluations` | Append-only; never deleted when a worker/doctor account is deactivated | Configurable (`policy_approved` required) |
| **Patient Identity & Consents** | `households`, `household_members`, `patient_consents` | Soft archive via `record_status = 'ARCHIVED'`; consent withdrawal tracked with timestamp | Configurable (`policy_approved` required) |
| **Referrals & Clinical Notes** | `referrals`, `referral_status_history`, `doctor_notes`, `doctor_advice` | Preserved longitudinally for care continuity | Configurable (`policy_approved` required) |
| **Audit & Security Logs** | `audit_events`, `security_events`, `login_events`, `access_denied_events`, `data_export_events` | Immutable append-only (`UPDATE`/`DELETE` blocked by triggers); archive before any approved purge | Configurable (`policy_approved` required) |
| **Sync Diagnostics** | `sync_batches`, `sync_items`, `sync_error_events` | Safe operational retention window after reconciliation | Configurable |
| **Redis Cache Keys** | `swasthsetu:*` | Ephemeral TTL (`120s`–`600s`) | Active by design |
| **Report Exports & Backups** | `village_aggregate_reports`, `pg_dump` backups | Encrypted storage with stakeholder-approved expiry | Configurable |

---

## 2. Core Lifecycle Rules

1. **Account Deactivation ≠ Record Deletion:** Setting `users.status = 'INACTIVE'` immediately revokes RLS access via `app_current_user_id()`, while preserving all historical visits, referrals, and audit attribution.
2. **Dry-Run Guardrail:** `BackgroundJobService.runRetentionEvaluation()` forces `dryRun = true` whenever `policyApproved = false`.
3. **Export Auditing:** Every export must write an immutable row to `data_export_events` (`contains_pii`, `approval_reference`, `correlation_id`).
