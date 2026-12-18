# SwasthSetu — Row Level Security (RLS) Policy Documentation

All 62 tables in `public` have both `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY` active (`0010_rls_policies.sql`).

---

## Role Access Matrix

| Domain / Tables | `ASHA_WORKER` | `DOCTOR` | `SUPERVISOR` | `SYSTEM_ADMIN` |
| --- | --- | --- | --- | --- |
| `organizations`, `phcs`, `villages` | Read assigned area | Read assigned PHC/villages | Read & manage villages in own org | Full |
| `users`, `user_role_assignments` | Read self only; cannot alter roles | Read self & PHC colleagues; cannot alter roles | Read/manage workers in own org; cannot grant roles | Full |
| `user_phc_assignments`, `user_village_assignments` | Read self only | Read self only | Manage assignments inside own org (never self) | Full |
| `households`, `household_members`, `patient_consents` | CRUD inside assigned villages | Read inside assigned PHC villages | **Denied raw clinical browsing** (defaults to aggregates) | Full |
| `health_visits`, `visit_vitals`, `visit_symptoms`, `visit_notes`, `risk_evaluations` | Insert & read own assigned village records; no delete | Read & review inside assigned PHC villages; no delete | **Denied raw visit/note browsing** | Read/Audit (no delete) |
| `referrals`, `referral_status_history` | Create & read for assigned villages | Read & update statuses in assigned PHC | Read/manage via exceptional visit workflow where authorized | Full (append-only history) |
| `doctor_notes`, `doctor_advice`, `follow_ups` | Read advice targeted to self; update delivery ack & follow-ups | Read & write for assigned PHC patients | No direct clinical notes access | Full |
| `doctor_village_assignments`, `doctor_camp_assignments`, `individual_doctor_visit_requests` | No access | Read own/PHC assignments | Full CRUD inside own org villages | Full |
| `response_tasks`, `village_coverage_targets`, `village_coverage_snapshots`, `outbreak_analyses`, `village_aggregate_reports` | Read coverage/targets for assigned villages | Read & verify outbreak/aggregate reports for PHC villages | Full operational access inside own org | Full |
| `advisories`, `notifications` | Read targeted advisories & own notifications; update read state | Read own notifications | Publish advisories & read own org notifications | Full |
| `sync_batches`, `sync_items`, `sync_conflicts`, `sync_device_registry` | Insert & read own batches/items | No direct sync batch access | Read sync status/errors for workers in own org | Full |
| `audit_events`, `security_events`, `login_events`, `access_denied_events`, `data_export_events` | Append own events; read own login events | Append own events; read own login events | Append own events; read org-scoped audit/export logs | Read & append (no update/delete) |
| `schema_migrations`, `retention_jobs` | Denied | Denied | Denied | Full |

---

## Fail-Closed Guarantees

- **Deactivated accounts:** `app_current_user_id()` filters `users.status = 'ACTIVE'`. Deactivating a user immediately revokes all row visibility and write capability without deleting historical medical records.
- **No self-escalation:** Non-admin users cannot insert or update `user_role_assignments`, and Supervisors cannot modify their own `user_phc_assignments` or `user_village_assignments`.
- **Verification:** Covered by `database/tests/002_rls_authorization_tests.sql`.
