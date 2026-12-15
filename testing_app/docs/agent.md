# SwasthSetu — Coding Agent Master Instructions

## Mission
Build SwasthSetu, an offline-first rural healthcare screening and coordination platform connecting ASHA workers, PHC doctors, and supervisors. The web application is developed first with realistic mock data, while keeping a clean API/data layer so the real backend and PostgreSQL can be integrated later without rewriting UI features.

## Confirmed product decisions
- Recommended stack: Next.js + React + TypeScript + Tailwind CSS for web; Android app planned separately; Node.js + Express backend; Python + FastAPI AI service; PostgreSQL central database; SQLite on Android.
- Current web development stage: frontend with realistic mock data. Backend integration is a later phase.
- Two web roles share one login page: `DOCTOR` and `SUPERVISOR`. Role determines the dashboard, navigation, permissions, and data scope.
- Supervisor assigns a doctor to a whole village for a scheduled medical visit/camp by default. Individual-patient doctor visit is an exceptional workflow when a critical patient cannot safely travel to PHC.
- Mobile app detects critical cases locally while offline. The critical result is visible immediately in the ASHA app and remains marked unsynced. After connectivity returns, it syncs to the central system and appears in the authorized doctor/supervisor workflows.
- Gemini may be integrated for aggregated village reports and health-pattern summaries. Never send patient names, phone numbers, email addresses, exact addresses, household identifiers, worker identifiers, or other direct personal identifiers to Gemini. Use aggregate or carefully de-identified medical-only payloads.
- AI is for screening insights and summaries, not diagnosis, prescriptions, or autonomous treatment decisions. A qualified clinician makes clinical decisions.
- Doctor and supervisor experiences must be distinct, not just one dashboard with a role toggle.

## Agent behavior
1. Read `rules.md`, `design.md`, and `phases.md` before implementation.
2. Implement only the current phase. Do not jump ahead or quietly expand scope.
3. Before changing architecture, database entities, auth assumptions, or risk rules, explain the proposed change and ask for approval.
4. Use mock data only through typed mock repositories/services. Do not hardcode mock records inside page components.
5. Keep frontend components, feature logic, API clients, validation, types, and mock repositories separated.
6. Use realistic synthetic demo data. Never use real villagers' or patients' personal or medical records in development.
7. All buttons and forms shown as functional must work. If a feature is not implemented, show a clear disabled/“coming in later phase” state rather than pretending it works.
8. Keep the project runnable after every phase. Report files changed, completed tasks, tests, and remaining issues.
9. Do not install unnecessary packages or introduce a second framework without justification.
10. Do not add prescription writing or full EHR functionality; these are out of scope.

## Current web MVP scope
- Shared login page and simulated authentication against mock users.
- Role-based route protection and role-specific navigation.
- Doctor dashboard: overview, triage queue, patient clinical profile/history, referral workflow, doctor notes/advice, outbreak insights mock view, maternal/child watchlist, reports mock view.
- Supervisor dashboard: overview KPIs, village grid/map placeholder, village detail, ASHA monitoring, doctor assignment, outbreak response tasks, escalation, coverage/targets, user/village management, broadcast advisory.
- Shared notifications, filters, date range, search, audit timeline mock data, loading/empty/error states, responsive layouts.
- AI report screens should initially use clearly labelled mock responses and a provider abstraction. Gemini integration is a later approved phase.

## Expected deliverables
- Maintainable Next.js TypeScript codebase.
- Responsive polished UI.
- Mock-data repositories and typed domain models.
- Role and permission definitions.
- README with setup, run, demo login, architecture, limitations, and next-phase integration notes.
- No secrets committed. Use `apps/web/.env.example` with placeholder variables only.
