# SwasthSetu — Implementation Phases

## Phase 0 — Repository setup and product skeleton
**Goal:** Establish a clean, runnable foundation.

Tasks:
- Create Next.js + TypeScript app with Tailwind.
- Set up linting, formatting, environment variable conventions, and shared layout.
- Define folder structure by feature.
- Add design tokens, reusable buttons, inputs, cards, badges, tables, dialogs, sidebars, and toast patterns.
- Add README and `.env.example`.
- No real patient data or secrets.

Acceptance:
- App runs locally.
- Responsive shell renders.
- Lint/typecheck pass.
- Reusable components are documented.

## Phase 1 — Authentication, RBAC, and shared shell
**Goal:** Common login with role-specific secure navigation.

Tasks:
- Login page with username/email, password, validation, loading/error state.
- Mock authentication service returns a typed user and role.
- Demo users for Doctor and Supervisor, clearly marked as development-only.
- Role-based redirect after login.
- Protected route/layout checks.
- Doctor and Supervisor sidebar/header layouts.
- Logout, profile menu, notification bell.
- Permission helper and route access-denied state.

Acceptance:
- Doctor login lands only in doctor experience.
- Supervisor login lands only in supervisor experience.
- Changing a frontend role selector or URL cannot grant access.
- Mock auth is isolated and documented as not production security.

## Phase 2 — Doctor dashboard and clinical workflows
**Goal:** Doctor can review screened patients and manage follow-up/referrals in mock mode.

Tasks:
- Overview KPI cards and recent critical cases.
- Triage queue with severity/time sorting and filters.
- Patient profile, household/village context, visit timeline, vitals charts.
- Referral workflow: New → Reviewed → Referred → Treated.
- Doctor notes/advice form, with “send to ASHA inbox” intent.
- Maternal/child watchlists.
- Outbreak insight mock cards with reason text and analysis period.
- Report generation interface using aggregated mock data only.

Acceptance:
- Queue filters and sort work.
- Patient detail opens from queue.
- Referral changes update mock state and create audit entries.
- Advice appears in a mock outgoing/advisory list.
- AI/outbreak content is visibly marked as mock or decision-support only.

## Phase 3 — Supervisor dashboard and operations
**Goal:** Supervisor sees operational and village-level health status without unnecessary patient identity exposure.

Tasks:
- Overview KPIs.
- Village status grid and map placeholder/visual alternative.
- Village detail with aggregate screening and risk counts.
- ASHA worker table: visits, coverage, last sync, pending sync, account status.
- 3+ days since sync warning.
- Doctor assignment to village/camp with dates, reason, owner, status.
- Exceptional individual-patient visit request workflow for immobile/untransportable critical patient; use limited necessary details and role authorization.
- Outbreak response task workflow and task statuses.
- Escalation display with configurable threshold in mock settings.
- Coverage and targets charts.
- Basic ASHA/village management mock forms.
- Broadcast advisory composition and mock inbox delivery.

Acceptance:
- Supervisor actions update mock records and audit events.
- Village assignment is the default doctor deployment model.
- Individual-patient doctor visit is visibly an exception.
- Supervisor screens use aggregate data by default and do not expose full clinical profiles.

## Phase 4 — Shared UX, quality, and responsive polish
**Goal:** Make the MVP coherent and usable.

Tasks:
- Global search scoped by role.
- Date range filters and notification feed.
- Loading, empty, offline/unavailable, error, and confirmation states.
- Keyboard accessibility, labels, focus states, contrast checks.
- Desktop/tablet/mobile layout testing.
- Synthetic demo dataset consistency.
- Test navigation, form validation, and mock workflows.

Acceptance:
- No broken links or inert controls.
- Typecheck and lint pass.
- Responsive layouts work on common viewport sizes.
- User-facing mock data labels are clear.

## Phase 5 — Backend integration readiness
**Goal:** Prepare the frontend to connect to real services without redesign.

Tasks:
- Define API contracts and typed DTOs.
- Replace mock repository implementations behind interfaces, not page components.
- Document Node/Express endpoints for auth, org, sync, patient/visit, risk, alert, referral, analytics, action, advisory, and audit modules.
- Define PostgreSQL schema and migrations in a separate backend phase.
- Define pagination, error format, idempotency, timestamps, and role-scope expectations.

Acceptance:
- UI consumes repository/service interfaces.
- Mock implementation can be swapped for HTTP implementation through configuration.
- API contracts and data mapping are documented.

## Phase 6 — Gemini report service (later, guarded integration)
**Goal:** Generate aggregate village summaries with privacy controls.

Tasks:
- Implement a separate FastAPI service or backend AI adapter.
- Send only aggregated/de-identified medical metrics and symptom counts.
- Add a server-side PII/identifier allowlist-denylist validation gate before every Gemini request.
- Never call Gemini directly from browser/mobile clients.
- Do not include names, phone, email, exact addresses, household IDs, patient IDs, ASHA IDs, free-text notes, photos, or unique identifiers.
- Use synthetic data in development.
- Add prompt versioning, timeout, retry limits, output validation, audit metadata, and clinician/supervisor verification label.
- Avoid small-group aggregates that could reveal an individual; configurable minimum group size and suppression are required.
- Confirm Google service terms, retention controls, region, consent/legal basis, and organizational security review before real health data is used. No claim of complete privacy just because names are removed.

Acceptance:
- Requests are rejected if forbidden identifiers or free text are present.
- AI output is labelled generated and non-diagnostic.
- Only aggregated medical information is sent.
- Failures do not block normal dashboard operations.

## Phase 7 — Production readiness (not part of mock MVP)
- Real authentication and backend authorization.
- PostgreSQL migrations, backups, encryption, and access controls.
- Android offline SQLite, client UUIDs, append-only visits, idempotent batch sync.
- Shared versioned risk rules and server-side recalculation.
- Security, privacy, clinical validation, field testing, audit, monitoring, and disaster recovery.
- Production deployment and operational runbooks.
