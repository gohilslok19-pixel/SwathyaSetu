# SWASTHSETU — COMPLETE PROJECT CONTEXT & ANTIGRAVITY BUILD PROMPT

> Paste this document into Google Antigravity as the project’s master context.  
> Build in phases. Do not attempt the entire system in one uncontrolled generation.

---

# 1. PROJECT IDENTITY

**Project name:** SwasthSetu  
**Category:** Rural healthcare screening, early-risk identification, and care coordination platform  
**Primary users:** ASHA healthcare workers, PHC doctors / Medical Officers, Block or ANM Supervisors  
**Core goal:** Help rural healthcare workers identify potential health risks earlier, maintain reliable digital screening records, and coordinate timely medical support for villagers.

## Problem statement

In many rural settings, ASHA workers visit households and screen villagers for basic health indicators such as blood pressure, temperature, blood sugar, symptoms, pregnancy-related warning signs, and child health indicators. Data is often written into paper diaries and later entered into office portals. This creates duplicate work, delayed visibility, lost records, and slow response to critical cases.

SwasthSetu replaces the paper-first workflow with an offline-first mobile application and a connected web platform.

The ASHA worker registers households and members, records health visits directly in the app, and receives an immediate local rule-based risk result—even without internet. When connectivity returns, records sync safely to a central database. Doctors can review critical cases and referrals. Supervisors can monitor villages, worker activity, screening coverage, and coordinate medical camps or individual visits when necessary.

**SwasthSetu is a screening and coordination tool, not a diagnostic or prescription system.** Clinical decisions belong to qualified medical professionals.

---

# 2. CONFIRMED PRODUCT DECISIONS

1. Use the recommended stack:
   - Web frontend: Next.js + React + TypeScript + Tailwind CSS.
   - Web UI components: reusable, accessible components; choose a consistent component library if useful.
   - Mobile: Android Studio, Kotlin or Java (decide before mobile implementation; do not mix both casually).
   - Mobile local database: SQLite.
   - Main backend: Node.js + Express, implemented initially as a modular monolith.
   - Central database: PostgreSQL.
   - AI service: Python + FastAPI, separately deployable.
   - AI provider for initial integration: Google Gemini, behind a server-side adapter.
2. Build the web frontend with **synthetic mock data first**. Real backend and PostgreSQL integration comes later.
3. One common login page for Doctor and Supervisor. Role comes from authenticated account; users cannot select a role to gain access.
4. Doctor and Supervisor must have distinct dashboards, navigation, permissions, and data scope.
5. Supervisor assigns a doctor to a whole village for a medical visit/camp by default.
6. In exceptional critical cases where a patient cannot safely travel to PHC, supervisor/doctor workflow may request or coordinate an individual patient visit.
7. ASHA mobile app detects critical conditions locally while offline. The critical alert appears immediately on the device, stays marked as pending sync, and appears in authorized web workflows after successful synchronization.
8. Gemini may receive only approved aggregated or de-identified medical metrics. No names, phone numbers, email, exact address, patient/household/worker IDs, precise GPS, free-text notes, photos, or other direct identifiers.
9. Removing names alone does not guarantee anonymization. Use aggregation, minimum group size, small-cell suppression, and a privacy gate.
10. AI summaries are decision support, not diagnosis, prescription, or autonomous treatment.
11. No prescription writing or full EHR functionality in MVP.
12. Use fictional synthetic data in development and demos. Never use real villagers’ health records in mock fixtures.

---

# 3. SYSTEM ARCHITECTURE

## Logical overview

ASHA Android App (offline-first)
→ local SQLite database
→ on-device versioned risk rules
→ sync API when network available
→ Node.js/Express modular backend
→ PostgreSQL central database
→ role-authorized Doctor and Supervisor web dashboards
→ aggregate analytics and AI reporting adapter
→ FastAPI AI service → Gemini

## Build strategy

Do not deploy 12 microservices for the MVP. Use a modular monolith in Node.js with clear folders/modules. Only the Python AI service is separate because it uses a different runtime and has a distinct privacy boundary.

## Backend logical modules

1. Auth & RBAC
2. Organization Management (PHC, village, ASHA assignment)
3. Sync Service
4. Household, Patient & Visit Service
5. Risk Engine
6. Alert Service
7. Referral & Follow-up Service
8. Analytics Service
9. AI Outbreak Service (FastAPI)
10. Report Service
11. Response / Action Service
12. Advisory / Notification Service
13. Audit Log

---

# 4. ASHA MOBILE APP REQUIREMENTS

**Target user:** Village health worker with basic smartphone skills, low-cost Android phone, and intermittent or weak internet.

Main question: “Aaj kise dekhna hai, aur jise dekha uska risk kya hai?”

## M1. Secure Login + PIN
- First login online using approved account credentials.
- Securely store refresh/session credentials using Android secure storage.
- Offline unlock using a 4-digit PIN.
- Store PIN verifier as a secure hash, never plaintext.
- Lock after 5 incorrect attempts.
- Auto-lock after configurable inactivity.
- Shared or lost phone must not expose health records.
- Provide logout and local data protection behavior.

## M2. Home / Today Screen
- Today’s planned follow-ups.
- High-risk patients.
- Visits completed.
- Pending visits.
- Pending sync count.
- Recent doctor advice and village advisories.
- Clear offline/sync status.

## M3. Household Registration
- Household head.
- House number or locally appropriate household label.
- Village.
- Household members.
- Client-generated UUIDs.
- Save locally first; work without network.

## M4. Member / Patient Profile
- Name and minimum necessary demographic details.
- Age, gender.
- Household and village relation.
- Health category tags:
  - Pregnant
  - Child under 5
  - Elderly
  - Chronic condition: BP, diabetes, TB or other approved category
- Category controls relevant form fields and risk rules.
- Access to personal details must be role-restricted.

## M5. Dynamic Health Visit Form
Common fields may include:
- Blood pressure.
- Blood sugar.
- Temperature.
- SpO2.
- Symptoms using selectable chips.
- Notes, only where needed.
- Date/time and worker identity.

Category-specific examples:
- Pregnancy: approved danger signs such as bleeding, swelling, reduced fetal movement.
- Child: weight, fever, diarrhoea and other approved screening fields.
- Chronic condition: relevant follow-up measurements.

UX:
- Minimize typing.
- Chips, steppers, dropdowns, numeric keypad.
- Save locally immediately.
- Clearly show required fields and units.
- No invented clinical thresholds.

## M6. On-device Risk Engine
- Runs offline using versioned `risk-rules.json` or equivalent typed rule package.
- Returns Normal / Warning / Critical (or GREEN / AMBER / RED).
- Shows explicit reasons, e.g. “Recorded BP is outside the configured critical range.”
- Rule set must be approved by qualified clinical stakeholders before production.
- Never diagnose.
- Store rule version and evidence with evaluation.
- Do not invent values or clinical thresholds in UI code.

## M7. Refer-to-Doctor Screen
For critical screening:
- Full-screen urgent guidance.
- Recorded risk reasons and values.
- Configured nearest PHC name and phone.
- Call PHC button where supported.
- Mark Referred action.
- Explain immediate next steps using clinically approved text.
- Clearly distinguish local alert from a doctor receiving it.

## M8. Offline Sync Engine
- Every record gets client UUID.
- Pending records stored locally.
- Batch sync when network returns.
- Use bounded batches (e.g. 50 records) with partial-success handling.
- Server responds with accepted IDs.
- Mark synced only after server acknowledgment.
- Idempotency prevents duplicates.
- Retry with backoff.
- Preserve failures for later retry.
- Never silently discard pending data.

## M9. Sync Status
- Pending count.
- Last successful sync.
- Sync Now button.
- Failed records and retry.
- Per-record status.
- Offline/online indication.

## M10. Patient Search & History
- Search by permitted name/household identifier.
- Visit timeline.
- Vitals trend charts.
- Follow-up due status.
- Works against local data offline.

## M11. Alerts / Advisory Inbox
- Pull during sync.
- Doctor advice for a specific patient.
- Supervisor village/block advisory.
- Read/unread state.
- Delivery and sync status where possible.

## M12. Follow-up Reminders
- Local notifications for high-risk follow-up based on approved schedule, e.g. 24–48 hours where clinically configured.
- Reminder timing must not be hardcoded as medical advice without approval.

## M13. My Performance
- Weekly visits.
- Coverage.
- High-risk flags.
- Use supportive, non-punitive operational metrics.

## M14. Language / Voice
- Hindi and English initially.
- Marathi may be added later.
- Voice input for notes only if enabled and privacy-reviewed.
- Clearly label language and microphone permissions.

---

# 5. DOCTOR WEB DASHBOARD

**Role:** PHC Medical Officer  
**Primary question:** “Kaun mareez serious hai, mujhe kya karna hai?”  
**Focus:** Patient-level clinical screening, triage, referral, and follow-up.

## Doctor navigation
- Overview
- Triage Queue
- Patient Records
- Referrals
- Doctor Advice
- Outbreak Insights
- Maternal & Child Watchlist
- Health Reports
- Notifications
- Profile
- Logout

## D1. Overview
- Total screened.
- New high-risk cases.
- Critical cases.
- Awaiting review.
- Referred.
- Follow-up due.
- Recent critical alerts.
- Referral status overview.
- Village-level concern summary.

## D2. Triage Queue
- Sort by severity, then time.
- Filters: pregnant, child, BP, sugar, fever, village, date, risk, referral status.
- Columns: patient, age, gender, village, category, latest visit, risk, reasons, vitals, ASHA, referral status, action.
- New synced critical cases show NEW badge.

## D3. Patient Clinical Profile
- Basic authorized identity.
- Household and village.
- Assigned ASHA.
- Health category and relevant history.
- Visit timeline.
- BP, temperature, glucose and other recorded trends.
- Risk history and reasons.
- Referral history.
- Doctor notes and follow-up.

## D4. Referral Workflow
Statuses: `NEW → REVIEWED → REFERRED → TREATED`
- View evidence and risk reasons.
- Update status.
- Record referral destination.
- Add notes.
- Track completion.
- Every status change records timestamp and user.

## D5. Doctor Notes / Advice to ASHA
- Clinical advice.
- Follow-up recommendation.
- Request repeat screening.
- PHC attendance recommendation.
- Checkbox “Send to ASHA”.
- Advice appears in ASHA inbox after sync.
- Show status where available.

## D6. AI Outbreak Insights
- Village-level syndrome cards: fever, diarrhoea/vomiting, respiratory symptoms.
- Recent count vs baseline.
- Attack rate only when valid population denominator is available.
- Analysis period and reason text.
- Run Analysis action.
- AI insight must be labelled “Screening insight; clinical verification required.”
- No automatic disease diagnosis.

## D7. Maternal & Child Watchlist
- High-risk pregnant women.
- Vulnerable or potentially malnourished/sick children.
- Last visit, village, risk, reasons, follow-up, action.
- Avoid unsupported diagnosis labels.

## D8. Outbreak Confirmation
- Doctor can confirm or mark false alarm.
- Confirmation creates supervisor response task.
- This is a later-phase feature; initial MVP may use a mock flow.
- Do not bypass clinician review if configured as a required workflow.

## D9. Disease Trend Explorer
- 14/30-day symptom trends.
- Village comparison.
- Aggregated trend visualization.
- Later phase.

**Out of scope:** Prescriptions and full EHR.

---

# 6. SUPERVISOR WEB DASHBOARD

**Role:** Block / ANM Supervisor / authorized operational admin  
**Primary question:** “Mera system chal raha hai? Kaun peeche hai?”  
**Focus:** Village, worker, coverage, medical deployment, and response operations.

## Supervisor navigation
- Overview
- Village Monitoring
- ASHA Workers
- Doctor Assignment
- Outbreak Response
- Coverage & Targets
- Reports & Analytics
- User Management
- Broadcast Advisory
- Notifications
- Profile
- Logout

## S1. Overview KPIs
- Villages.
- Visits this week.
- High-risk count.
- Active alerts.
- Unsynced devices.
- Active ASHA workers.
- Household coverage.
- Pending response tasks.

## S2. Village Status Grid / Map
Each village:
- Name.
- Assigned PHC.
- Assigned doctor.
- ASHA count.
- Household coverage.
- Screenings.
- High-risk count.
- Last data time.
- NORMAL / WARNING / CRITICAL status.
- Status reason.

Village detail:
- Aggregated screening and risk counts.
- Coverage.
- ASHA activity.
- Trends.
- Active response tasks.
- Medical visit history.

## S3. ASHA Worker Monitoring
- Name and worker ID as authorized.
- Assigned village.
- Visits/week.
- Coverage.
- High-risk flags count.
- Last sync.
- Pending sync.
- Account status.
- 3+ days without sync is a warning.
- Operational performance must not be punitive or reveal unnecessary patient details.

## S4. Doctor Assignment
Default workflow:
- Supervisor selects a village.
- Select PHC doctor.
- Assign village medical visit/camp.
- Schedule date/time.
- Record reason, priority, and status.
- Track assignment.

Exceptional workflow:
- Request doctor visit to an individual critical patient only when patient cannot safely travel to PHC.
- Record reason, urgency, requester, assigned clinician, schedule, status, and audit trail.
- Limit patient details to authorized roles and minimum necessary.

Statuses: `PENDING → ASSIGNED → IN PROGRESS → COMPLETED`

## S5. Outbreak Response Management
Alert → action assigned → in progress → completed.

Actions:
- Send doctor to village.
- Organize medical camp.
- ORS distribution.
- Water testing.
- Additional screening.
- PHC escalation.
- Custom task.

Fields:
- Village.
- Alert reference.
- Action.
- Owner.
- Priority.
- Deadline.
- Description.
- Status.
- Completion notes.

## S6. Alert Escalation
- Critical alert.
- Village.
- Alert age.
- Owner.
- Acknowledgment.
- Escalation state.
- Threshold configurable.
- Audit acknowledgment and escalation.

## S7. Coverage & Targets
- Total households.
- Screened households.
- Coverage %.
- Pregnant women screened.
- Children screened.
- Elderly screened.
- Weekly/monthly target vs achieved.
- Village comparisons.

## S8. User & Village Management
- Create ASHA account.
- Assign worker to village.
- Assign households.
- Manage village/PHC relationships.
- Deactivate/reactivate account.
- Audit all administrative actions.

## S9. Broadcast Advisory
- Title and message.
- Village/block target.
- Priority.
- Expiry.
- Publish to relevant ASHA app inbox after sync.
- Show delivery/sync state when available.

## Supervisor privacy
- Default to aggregates and operational details.
- Do not show complete patient names or clinical profiles unless an explicitly authorized workflow requires limited access.
- Doctor and Supervisor must not have interchangeable permissions.

---

# 7. SHARED WEB REQUIREMENTS

- One login page.
- Secure authentication.
- Role-based routes and API permissions.
- Role-specific sidebar.
- Notification bell and filtered alert feed.
- Search and date filters.
- Audit trail.
- Responsive desktop/tablet/mobile.
- Loading, empty, error, success, and confirmation states.
- Accessible labels, keyboard focus, and adequate contrast.
- All buttons must work or be clearly disabled.
- No fake “live” data claims.
- Mock records must be visibly identified during development.

---

# 8. CENTRAL DATABASE — FUTURE DESIGN TARGET

Use PostgreSQL. Build migrations and constraints in the backend integration phase, not by coupling the frontend directly to database tables.

Conceptual entities:
- User
- Role
- Permission
- PHC
- Village
- Household
- Patient/Member
- ASHA Assignment
- Health Visit
- Visit Vital
- Visit Symptom
- Category Screening
- Risk Rule Set
- Risk Evaluation
- Alert
- Referral
- Doctor Note
- Follow-up
- Doctor Village Assignment
- Individual Doctor Visit Request
- Outbreak Analysis
- Aggregated Village Report
- Response Task
- Advisory
- Notification
- Sync Batch
- Sync Item
- Audit Event

Data rules:
- UUID identifiers.
- Timestamps.
- Visits append-only.
- Risk evaluation stores evidence and rule version.
- Referral/alert status changes are auditable.
- Backend enforces role, PHC, and village scope.
- Minimize collected and retained personal data.
- Use synthetic data for development.

---

# 9. GEMINI AI PRIVACY AND REPORTING DESIGN

## Purpose
Generate a daily or periodic village-level health summary for supervisors and authorized clinicians:
- screened count,
- healthy/normal screening count,
- warning/critical count,
- symptom/category distribution,
- trends vs baseline,
- possible unusual patterns,
- recommended operational review actions,
- plain-language summary.

## Data permitted to leave SwasthSetu
Only approved aggregated or carefully de-identified medical metrics, such as:
- reporting period,
- total screenings,
- broad age/category counts,
- symptom counts,
- risk level counts,
- aggregate vital range counts,
- trend/baseline statistics,
- suppression indicators.

## Never send to Gemini
- Name.
- Phone number.
- Email.
- Exact home/street address.
- Patient ID.
- Household ID.
- ASHA/worker ID.
- User account ID.
- Precise GPS.
- Free-text notes.
- Photos.
- Documents.
- Raw patient-level visit records.
- Rare combinations or small cohorts that could identify a person.

## Required privacy gate
- AI requests originate only from server-side service.
- Never expose Gemini API key in frontend/mobile.
- Use strict allowlist schema for payload fields.
- Reject unexpected fields.
- Suppress small groups and risky combinations.
- Check payload before transmission.
- Keep synthetic data in development.
- Review provider terms, retention, region, legal basis, consent, and security before production.
- Removing names alone is not sufficient to guarantee anonymization.

## AI safety
- AI is not a diagnostic system.
- Do not make treatment or referral decisions autonomously.
- Output must show “AI-generated; verify before action.”
- Doctor/supervisor review remains required.
- AI failure must not block app screening, syncing, alerts, or normal dashboards.
- Use timeout, bounded retry, output validation, and failure states.

---

# 10. MOCK DATA AND FRONTEND DEVELOPMENT

Build frontend first using realistic fictional data.

Requirements:
- Mock data belongs in typed fixtures/repositories.
- Components consume repository/service interfaces.
- Do not embed sample records directly inside pages.
- Use consistent IDs and relationships across users, villages, households, patients, visits, alerts, referrals, and tasks.
- Include normal, warning, critical, pending, reviewed, referred, and completed examples.
- Clearly label demo data.
- Mock actions should update local UI state and add mock audit events.
- Keep an API abstraction so mock repositories can later be replaced by HTTP services.

---

# 11. DEVELOPMENT PHASES

## Phase 0 — Foundation
- Initialize Next.js + TypeScript + Tailwind.
- Configure lint/typecheck/format.
- Create design tokens and shared UI primitives.
- Organize folders by feature.
- Add README and `.env.example`.
- Verify local run.

## Phase 1 — Login, RBAC, and shared shell
- Common login.
- Mock auth service.
- Doctor and Supervisor demo users.
- Role-based redirect and route protection.
- Distinct layouts and sidebars.
- Logout, profile, notifications.
- Access denied page.
- Clearly mark mock auth as development-only.

## Phase 2 — Doctor Dashboard
- Overview KPIs.
- Triage queue and filters.
- Patient profile and history.
- Vitals charts.
- Referral workflow.
- Doctor advice.
- Maternal/child watchlist.
- Outbreak mock insights.
- Report screen.

## Phase 3 — Supervisor Dashboard
- Overview KPIs.
- Village status grid/map placeholder.
- Village detail and aggregate trends.
- ASHA monitoring and last-sync warning.
- Doctor village/camp assignment.
- Exceptional individual-patient visit request.
- Outbreak response tasks.
- Escalation.
- Coverage and targets.
- Basic user/village management.
- Broadcast advisory.

## Phase 4 — Shared polish
- Global search.
- Filters.
- Notifications.
- Loading/empty/error states.
- Responsive layouts.
- Accessibility.
- Workflow tests.
- Consistent mock data.

## Phase 5 — Backend integration readiness
- Typed API contracts.
- Repository interfaces.
- HTTP service implementation behind interfaces.
- Endpoint documentation.
- PostgreSQL schema/migrations plan.
- Pagination, idempotency, error format, timestamps, authorization expectations.

## Phase 6 — Gemini aggregate reporting
- FastAPI AI adapter.
- Strict aggregate payload schema.
- PII/identifier gate.
- Small-cell suppression.
- Output validation and human-review labels.
- Provider configuration and secrets in environment.
- Synthetic-data tests.
- Never send real data until privacy/legal/security review.

## Phase 7 — Production/mobile integration
- Production auth and RBAC.
- PostgreSQL migrations and backups.
- Android SQLite and offline UX.
- Versioned on-device/server risk rules.
- UUID and idempotent sync.
- Partial sync and retry.
- Security and clinical validation.
- Field testing, monitoring, incident response, deployment.

---

# 12. CODING AGENT RULES

1. Read this master context before coding.
2. Also read `agent.md`, `phases.md`, `design.md`, and `rules.md` if present.
3. Implement only the current phase.
4. Do not change stack or architecture without asking.
5. Do not invent clinical thresholds, medical claims, or treatment advice.
6. Do not implement prescriptions or full EHR.
7. Do not use real health data in mock mode.
8. Do not send personal identifiers to Gemini.
9. Do not put AI provider keys in browser or mobile code.
10. Do not treat frontend route guards as security.
11. Do not mark offline records synced without server acceptance.
12. Do not silently discard sync failures.
13. Do not use color alone to communicate risk.
14. Keep components modular and typed.
15. No giant monolithic page/component.
16. All displayed actions must work or be clearly disabled.
17. Run lint, typecheck, and relevant tests after each phase.
18. Keep README and setup instructions current.
19. Report files changed, tests run, phase status, and known limitations.
20. If a requirement is unclear or conflicting, ask instead of guessing.

---

# 13. ANTIGRAVITY FIRST TASK

Do not generate the whole project at once.

First:
1. Inspect the current workspace.
2. Read this complete context.
3. Summarize the intended architecture and confirmed decisions.
4. Propose a clean folder structure.
5. Identify any missing setup decisions.
6. Start Phase 0 only.
7. Create the app skeleton, shared design tokens, reusable UI primitives, README, and `.env.example`.
8. Verify that the app runs and typechecks.
9. Report completion and wait for approval before Phase 1.

After Phase 0 approval, proceed phase by phase.

**Final goal:** Build a secure, professional, responsive SwasthSetu platform that supports offline ASHA screening, timely clinical triage, village-level supervision, privacy-preserving AI reports, and reliable future backend integration.
