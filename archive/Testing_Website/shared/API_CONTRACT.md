# SwasthyaSetu Backend ↔ Frontend API Contract

All endpoints on `sync-api` use the standard envelope:

- **Success:** `{ "success": true, "data": ... }`
- **Error:** `{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "..." } }`

Protected endpoints expect `Authorization: Bearer <supabase_access_token>`.

## 1. Health & Auth
- `GET /health` → `{ ok: true, service: "sync-api", timestamp }`
- `GET /auth/me` → `UserProfile` (`id`, `email`, `full_name`, `role`, `village_id`, `phc_name`)

## 2. Mobile Offline Sync
- `POST /sync/push`
  - Body (`SyncPushRequest`): `{ device_id, families[], patients[], visits[] }` (max 200 records)
  - Response (`SyncPushResponseData`): `{ accepted_ids: string[], failed: [{ id, reason }], server_time }`
- `GET /sync/pull?since=<ISO>&limit=200`
  - Response (`SyncPullResponseData`): `{ families[], patients[], visits[], next_cursor, server_time }`

## 3. Web Dashboard (Doctor / Supervisor)
- `GET /dashboard/overview?days=14` → `DashboardOverviewData`
- `GET /villages` → `VillageSummary[]`
- `GET /villages/:id?days=14` → `VillageDetail`
- `GET /patients?risk=&village=&status=&search=&sort=&dir=&page=1&page_size=10` → `PaginatedPatientsData`
- `GET /patients/:id` → `PatientDetail`
- `PATCH /patients/:id/referral-status` — Body `{ referral_status: "New" | "Reviewed" | "Referred" | "Treated" }` → `Patient`
- `POST /patients/:id/notes` — Body `{ note: string }` → `DoctorNote`
- `GET /alerts?status=` → `AlertItem[]`
- `PATCH /alerts/:id` — Body `{ status: "Active" | "Acknowledged" | "Resolved", assigned_to?: string }` → `AlertItem`
- `GET /workers` → `WorkerSyncStatus[]`

## 4. AI Gateway
- `POST /ai/analyze` — Body `{ village_id?: string }` → `{ analyzed_villages: number, generated_alerts: number, analysed_at: string }`
- `GET /ai/village-status/:id` → `{ village_id, status, reason, updated_at }`
- `GET /ai/report/:villageId` → `AiReport`
