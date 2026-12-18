# SwasthSetu — Database Architecture (Phase A)

## 1. Architectural Role of Each Data Store

| Layer | Technology | Authority & Purpose |
| --- | --- | --- |
| **Central Database** | PostgreSQL (Supabase managed) | Single authoritative source of truth for users, org scope, patients, append-only screening visits, risk evaluations, referrals, assignments, sync state, and audit logs. |
| **Mobile Offline DB** | SQLite (Android) | Local field storage for assigned villages, households, visits, local rule-based risk evaluations, and pending sync queues. Never connects directly to PostgreSQL. |
| **Optional Cache (Phase F)** | Redis (Upstash) | Non-authoritative cache for dashboard summaries, rate limits, and short-lived coordination. Core workflows must keep working via PostgreSQL if Redis is unavailable. |
| **Object Storage (Future)** | Private Supabase Storage | Server-authorized private buckets for approved exports/documents only, accessed via short-lived signed URLs. |

---

## 2. Core Entity Relationship Overview

```mermaid
erDiagram
    organizations ||--o{ phcs : "contains"
    phcs ||--o{ villages : "serves"
    villages ||--o{ households : "contains"
    households ||--o{ household_members : "has"
    users ||--o{ user_role_assignments : "holds"
    roles ||--o{ user_role_assignments : "assigned_to"
    household_members ||--o{ health_visits : "screened_in"
    health_visits ||--o{ visit_vitals : "records"
    health_visits ||--o{ visit_symptoms : "reports"
    health_visits ||--o{ risk_evaluations : "evaluated_by"
    risk_rule_sets ||--o{ risk_evaluations : "governs"
    health_visits ||--o{ referrals : "triggers"
    referrals ||--o{ referral_status_history : "tracks"
    villages ||--o{ doctor_village_assignments : "receives"
    villages ||--o{ response_tasks : "coordinates"
    sync_batches ||--o{ sync_items : "contains"
    sync_batches ||--o{ health_visits : "delivers"
```

---

## 3. Core Design Guarantees

1. **UUID Primary Keys & UTC Timestamps:** Every entity synced or referenced across services uses `UUID` keys and UTC `TIMESTAMPTZ`. Server receipt (`server_received_at`) is stored independently from device capture (`recorded_at`).
2. **Append-Only Medical Visits & Audit Logs:** `health_visits` blocks `DELETE` via trigger (`trg_health_visits_no_delete`); corrections append a new visit linked via `supersedes_visit_id`. Security and audit tables (`audit_events`, `security_events`, `login_events`, `access_denied_events`, `data_export_events`, `referral_status_history`) block both `UPDATE` and `DELETE`.
3. **Exact Numeric Vitals:** `visit_vitals.numeric_value` uses `NUMERIC(10, 2)` paired with explicit constrained `unit` values.
4. **Versioned Clinical Rules:** `risk_evaluations` preserves both `rule_set_id` and `rule_version` plus explicit `risk_evaluation_reasons`. No clinical thresholds are hardcoded in database DDL or seeds.
5. **Privacy Minimization:** No Aadhaar or unnecessary government IDs are collected. Aggregate analytics (`outbreak_analyses`, `village_aggregate_reports`) enforce denominator checks before attack-rate calculation and track `small_cell_suppressed` flags.

---

## 4. Staged Implementation Roadmap

- **Phase A (Implemented in `database/`):** Core 61-table PostgreSQL schema, constraints, indexes, append-only & state-machine triggers, synthetic dev seed, and SQL verification suite.
- **Phase B (Next, pending approval):** Supabase Row Level Security (`policies/`), role/PHC/village scope functions, and authorization tests.
- **Phase C–H:** Backend connection pool & repositories, healthcare workflow services, offline batch sync API, Redis/background jobs, backup/DR runbooks, and load testing.
