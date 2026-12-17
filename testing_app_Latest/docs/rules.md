# SwasthSetu — Coding, Privacy, Security, and Product Rules

## Scope and change control
1. Follow the approved phase in `phases.md`.
2. Do not implement features outside the current phase without asking.
3. Do not change stack, role model, data ownership, or API boundaries without approval.
4. If requirements conflict, stop and report the conflict instead of guessing.
5. Keep the application runnable and type-safe after each change.

## Code quality
1. Use TypeScript strict mode and typed domain models.
2. Avoid `any`; explain and isolate unavoidable exceptions.
3. Keep components focused and reusable.
4. Put data access behind repository/service interfaces.
5. Do not embed mock data in page or presentation components.
6. Keep validation schemas and permission checks centralized.
7. Use consistent naming, formatting, and error handling.
8. Add tests for critical logic and permission behavior.
9. No secrets, API keys, passwords, or real health data in source control.
10. `apps/web/.env.example` must contain placeholders only.

## Mock data
1. Use synthetic, fictional data only.
2. Mark demo/mock content clearly in development.
3. Do not present mock metrics as real village health results.
4. Keep mock users and demo credentials development-only.
5. Make mock services easy to replace with real API services.

## Authentication and RBAC
1. One login page; role is returned by the authentication service, never chosen by the user to gain access.
2. Roles: `DOCTOR`, `SUPERVISOR`; future roles require explicit design approval.
3. Frontend route guards improve UX but are not security boundaries.
4. Backend must enforce identity, role, permission, PHC/village scope, and resource access.
5. Never trust role, user ID, village ID, or permissions supplied by client request without server verification.
6. Use secure session/token handling; do not store sensitive tokens in localStorage.
7. Logout invalidates the session where backend auth is implemented.
8. Unauthorized access must fail closed.
9. Audit privileged actions and access to sensitive records.

## Privacy and health data
1. Collect and display only the data required for the user's task.
2. Supervisor view defaults to aggregated village/worker metrics; minimize patient names and clinical detail.
3. Doctor access is limited to authorized clinical scope.
4. Never use real personal or medical data in mock mode, screenshots, test fixtures, or AI prompts.
5. Do not log patient names, phone numbers, email, exact addresses, free-text clinical notes, or tokens in application logs.
6. Encrypt data in transit and at rest in production architecture; document key and access management.
7. Define consent, purpose limitation, retention, deletion/correction, incident response, and applicable legal review before production deployment.
8. A development demo is not a production-ready healthcare system.

## Gemini / external AI
1. Gemini calls must go through a server-side AI adapter, never directly from browser or Android client.
2. Do not send names, phone numbers, email, exact addresses, patient/household/worker IDs, precise GPS, free text, photos, or other direct identifiers.
3. Send only approved aggregate or de-identified medical metrics necessary for the requested report.
4. Apply an allowlist schema and a denylist/PII validation gate before transmission.
5. Suppress small groups and rare combinations that could enable re-identification.
6. Removing direct names alone does not guarantee anonymization.
7. Use only synthetic data during development and testing.
8. Validate Google service terms, retention, security settings, processing region, and organizational/legal requirements before any real health data use.
9. Label outputs as AI-generated decision support; require human verification.
10. AI must not diagnose, prescribe, or autonomously trigger treatment.
11. Store model/provider, prompt version, input aggregate period, output, and review status as permitted; avoid storing raw sensitive prompts unnecessarily.
12. AI failure or timeout must not block screening, alerts, referrals, or core dashboards.

## Clinical safety
1. SwasthSetu is screening and care coordination, not diagnosis.
2. Never invent clinical thresholds or treatment advice.
3. Risk rules must be versioned, reviewed by qualified clinical stakeholders, and testable.
4. Every risk flag must show its reason and recorded value.
5. Clinical thresholds and emergency instructions must be configurable and approved before production.
6. Human clinician remains responsible for diagnosis and care decisions.
7. Do not imply that a dashboard alert guarantees that a doctor has received or acted on it.
8. Clearly distinguish local device alert, sync pending, server received, reviewed, referred, and treated states.

## Offline sync and data integrity (future mobile/backend)
1. Local app must remain usable without network.
2. Generate UUIDs client-side.
3. Health visits are append-only.
4. Use idempotent server processing.
5. Mark records synced only after server returns accepted IDs.
6. Handle partial success, retry with backoff, duplicate submissions, and sync conflict logs.
7. Preserve original risk evidence and rule version.
8. Never silently discard failed or pending records.

## UX and accessibility
1. All interactive controls must perform their stated action or be clearly disabled.
2. Include loading, error, empty, success, and confirmation states.
3. Never communicate risk by color alone.
4. Ensure labels, keyboard navigation, focus states, and adequate contrast.
5. Keep critical alerts prominent without excessive alarm styling.
6. Responsive layouts must support desktop, tablet, and mobile screens.

## Definition of done
A task is complete only when:
- It matches the phase and approved design.
- Typecheck and lint pass.
- Relevant tests pass.
- UI states are handled.
- Mock vs real behavior is clearly identified.
- No secrets or sensitive data are introduced.
- Agent reports changes, verification performed, and known limitations.
