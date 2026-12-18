# SwasthSetu — Offline Sync Engine Design (Phase E)

## 1. End-to-End Sync Flow

```mermaid
sequenceDiagram
    participant App as Android SQLite App
    participant API as Backend Sync API (/api/v1/sync/batches)
    participant Auth as Auth & Village Scope Guard
    participant DB as PostgreSQL (Supabase + RLS)

    App->>App: Generate client UUIDs & evaluate risk rules offline
    App->>API: POST batch (1..50 items) + deviceUuid + clientBatchUuid
    API->>Auth: Verify active user, active device, and village scope
    API->>DB: Check idempotency (client_batch_uuid)
    loop Per item inside SAVEPOINT
        API->>DB: Validate & insert/deduplicate (client_event_uuid)
        DB-->>API: ACCEPTED or REJECTED/CONFLICT/RETRYABLE_ERROR
    end
    API-->>App: Item-level acknowledgments + batch status
    App->>App: Mark ONLY ACCEPTED items as synced; retain failures for retry
```

---

## 2. Guarantees Implemented in `OfflineSyncService` & `PostgresSyncRepository`

1. **Client-Generated UUIDs & Idempotency:**
   - `sync_batches.client_batch_uuid` is `UNIQUE`. Replaying an already processed batch returns the stored batch status safely.
   - `sync_items` enforces `UNIQUE (entity_type, client_event_uuid)`.
   - `health_visits.client_event_uuid` is `UNIQUE`; `recordVisitWithEvaluation()` returns `{ created: false }` on replays without creating duplicate visits.
2. **Partial Success via PostgreSQL `SAVEPOINT`:**
   - Each batch item executes inside `SAVEPOINT sp_sync_item_N`.
   - Invalid units, missing fields, or out-of-scope villages roll back **only** that item, record `REJECTED`/`CONFLICT`/`RETRYABLE_ERROR` in `sync_items` + safe diagnostics in `sync_error_events`, and allow valid items in the same batch to commit.
3. **Never Trust Client Authority:**
   - Device status is verified in `sync_device_registry` (`assigned_user_id = actor.userId`, `is_active = true`, `revoked_at IS NULL`).
   - Village scope is verified on the server (`requireVillageScope`) and enforced by PostgreSQL RLS (`0010_rls_policies.sql`).
4. **Timestamps & Append-Only Visits:**
   - Device capture time (`recorded_at`) is preserved separately from server receipt time (`server_received_at`).
   - Corrections append a new visit linked via `supersedes_visit_id`; historical visits are never deleted.
5. **No Silent Failure & Safe Logging:**
   - Failed items return `retryable: true | false` and remain pending on the Android device.
   - `sync_error_events` stores error category/code and sanitized messages—never raw clinical notes or patient PII.
