# SwasthSetu — Product, UX, and Architecture Design

## Product principle
SwasthSetu is a screening, early-risk identification, and care-coordination system for rural healthcare. It supports ASHA workers and medical teams; it does not diagnose or prescribe.

## Roles and product questions
- ASHA mobile app: “Aaj kise dekhna hai, aur jise dekha uska risk kya hai?”
- Doctor web dashboard: “Kaun mareez serious hai, mujhe kya karna hai?”
- Supervisor web dashboard: “Mera system chal raha hai? Kaun peeche hai?”

## Confirmed architecture
- Web frontend: Next.js / React / TypeScript / Tailwind.
- Mock data first, backend integration later.
- Main backend planned: Node.js + Express modular monolith.
- AI service planned: Python + FastAPI, separate deployment.
- Main database planned: PostgreSQL.
- Android local storage planned: SQLite.
- Web mock repository interfaces must be designed to map to future API responses.
- Logical backend modules, not many independently deployed microservices at MVP: Auth/RBAC, Org, Sync, Patient/Visit, Risk, Alert, Referral/Follow-up, Analytics, AI Outbreak, Report, Response/Action, Advisory/Notification, Audit.

## User experience
### Common login
One login screen. No user-controlled role switch. Authenticated role determines destination and allowed navigation. Demo credentials only for development and must not be production defaults.

### Doctor information architecture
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

Doctor UI prioritizes patient-level clinical information and urgent action. Queue sorting: severity first, then time. Risk badges must always include explanatory text.

### Supervisor information architecture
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

Supervisor UI prioritizes village and worker operational aggregates. Minimize patient names and do not expose clinical detail unless a documented permission and workflow require it.

## Doctor assignment policy
- Default: assign a doctor to a village for a scheduled visit or camp.
- Exception: request a doctor visit for an individual critical patient who cannot safely travel to PHC.
- Record reason, urgency, requester, assignment, schedule, status, and audit events.
- Avoid implying the web system itself guarantees emergency response. Show local emergency guidance and escalation contact information configured by the deployment.

## Offline and sync behavior (mobile/backend design)
- Local risk engine must work without network.
- Critical screening result is immediately shown to ASHA on device.
- Local record and alert remain pending sync until server acknowledges accepted IDs.
- Use client-generated UUIDs, append-only visits, idempotent server writes, retry/backoff, and partial-batch handling.
- A synced alert appears in authorized web queues.
- UI must distinguish locally detected, pending sync, received by server, reviewed, and actioned states.
- Never mark a record synced before server acceptance.

## Risk and clinical UX
- Risk result: GREEN / AMBER / RED (or Normal / Warning / Critical).
- Every result includes rule-triggered reasons and recorded values.
- Rules are versioned and clinically reviewed; do not invent threshold values in frontend code.
- Screening guidance is not a diagnosis.
- Red alert should provide the configured next-step guidance, PHC contact, and “mark referred” workflow.
- Avoid relying on color alone; use labels, icons, and text.

## Gemini privacy boundary
Gemini is used only for aggregate village health reports, patterns, and plain-language summaries.
Allowed payload examples:
- reporting period,
- village/block aggregate pseudonymous code where needed,
- total screened count,
- broad age/category counts,
- symptom counts,
- validated risk-level counts,
- trend/baseline statistics,
- suppression indicators for small groups.

Forbidden payload:
- patient or household name,
- phone number,
- email,
- exact street/home address,
- patient/household/ASHA/user IDs,
- precise GPS coordinates,
- direct identifiers,
- free-text notes or transcripts,
- photos or documents that may contain identifiers,
- combinations of rare conditions and small groups that could re-identify someone.

Use data minimization, aggregation, small-cell suppression, server-side validation, and no browser-side Gemini API key. Removing names alone is not sufficient to guarantee anonymization. AI output requires human review and must not be used as an automated diagnosis or treatment decision.

## Data domain (conceptual entities)
- User, Role, Permission, Session
- PHC, Village, Household
- Patient/Member, ASHA Assignment
- HealthVisit, VisitVital, VisitSymptom, CategoryScreening
- RiskRuleSet, RiskEvaluation, Alert
- Referral, DoctorNote, FollowUp
- DoctorVillageAssignment, IndividualDoctorVisitRequest
- OutbreakAnalysis, AggregatedVillageReport
- ResponseTask, Advisory, Notification
- SyncBatch, SyncItem, AuditEvent

## Data rules
- IDs are UUIDs.
- All records have created/updated timestamps where appropriate.
- Visits are append-only; corrections create a new visit/correction event, not silent overwrites.
- Store source and rule version for risk evaluations.
- Track alert and referral lifecycle transitions.
- Audit privileged access and mutations.
- Enforce role and village/PHC scope on backend APIs.
- Do not send personal identifiers to AI providers.
- Development uses synthetic records only.

## UI design
- Healthcare SaaS, clean white/off-white canvas, navy primary, teal secondary, restrained green/amber/red states.
- Clear hierarchy, readable tables, strong contrast, accessible forms.
- Reusable cards, badges, filters, data tables, charts, timeline, drawer, modal, and notification components.
- Desktop-first operational dashboards, responsive tablet/mobile support.
- Avoid overdecorated charts, fake real-time claims, and dense small text.
