# SwasthSetu

Rural healthcare screening, early-risk identification, and care-coordination platform connecting ASHA workers, PHC doctors, and supervisors.

> **Important Scope Notice:** SwasthSetu is a screening and care-coordination tool, **not** a diagnostic or prescription system. Clinical decisions belong to qualified medical professionals.

---

## Current Status: Phase 1 — Authentication, RBAC & Shared Shell

Implemented:
- **Phase 0 (Foundation):** Next.js 15 (App Router), React 19, TypeScript (`strict: true`), Tailwind CSS v4, ESLint, Prettier, design tokens, reusable accessible UI primitives (`apps/web/src/components/ui/`), and responsive shell (`apps/web/src/components/layout/`). UI foundation kit remains inspectable at `/ui-foundation`.
- **Phase 1 (Auth, RBAC & Role Shells):**
  - Common `/login` page with client/server validation, loading/error states, and clearly marked **development-only** synthetic demo credential helpers.
  - Isolated `MockAuthService` (`apps/web/src/services/mock/mockAuthService.ts`) behind `AuthService` interface (`apps/web/src/services/authService.ts`). **Not production security.**
  - Signed HTTP-only cookie session (`apps/web/src/lib/session.ts` + `/api/auth/login`, `/api/auth/logout`, `/api/auth/session`, `/api/auth/notifications`). No tokens stored in `localStorage`.
  - Centralized RBAC permissions & route guards (`apps/web/src/features/auth/permissions.ts`, `apps/web/src/middleware.ts`, and server-side layout checks in `/doctor/layout.tsx` & `/supervisor/layout.tsx`).
  - Distinct **Doctor** (`/doctor`, `/doctor/notifications`, `/doctor/profile`) and **Supervisor** (`/supervisor`, `/supervisor/notifications`, `/supervisor/profile`) navigation shells, profile menu, notification bell/feed, logout, and explicit **Access Denied** view when crossing role boundaries.

**Upcoming Phases (not yet implemented):**
- **Phase 2:** Doctor dashboard, triage queue, patient clinical profile, referral workflow, doctor advice, maternal/child watchlist, and mock outbreak insights.
- **Phase 3:** Supervisor dashboard, village status grid, ASHA sync monitoring, doctor camp assignment, exceptional individual visit workflow, tasks, and broadcast advisories.
- **Phase 4:** Global scoped search, filters, responsive/accessibility polish, and full workflow tests.
- **Phase 5:** Typed API contracts & Node.js + Express + PostgreSQL integration.
- **Phase 6:** FastAPI + Gemini aggregate reporting with strict PII/small-cell privacy gate.

---

## Development-Only Demo Credentials

> **Warning:** These synthetic accounts exist solely for local Phase 1–4 development and testing. Never use these in production.

| Role | Email / Username | Password | Landing Route |
| --- | --- | --- | --- |
| `DOCTOR` | `doctor@swasthsetu.demo` / `dr.meera` | `DemoDoctor#2026` | `/doctor` |
| `SUPERVISOR` | `supervisor@swasthsetu.demo` / `sup.rajesh` | `DemoSupervisor#2026` | `/supervisor` |

Users cannot choose a role on `/login`; the authenticated account determines the assigned role and workspace. Attempting to navigate to `/supervisor` as a `DOCTOR` (or `/doctor` as a `SUPERVISOR`) triggers the server-enforced **Access Denied** screen.

---

## Folder Structure

```text
SwathyaSetu/
├── apps/
│   └── web/
│       ├── src/
│       ├── tests/
│       ├── package.json
│       ├── tsconfig.json
│       ├── next.config.ts
│       ├── eslint.config.mjs
│       └── .env.example
├── docs/
│   ├── SWASTHSETU_MASTER_CONTEXT.md
│   ├── agent.md
│   ├── design.md
│   ├── phases.md
│   └── rules.md
├── .gitignore
├── package.json
└── README.md
```

---

## Local Setup & Commands

```bash
# 1. Copy environment template (PowerShell)
Copy-Item apps\web\.env.example apps\web\.env.local

# 2. Install dependencies
npm run install:web

# 3. Run development server
npm run dev

# 4. Run verification checks
npm run typecheck
npm run lint
npm test
npm run build
```

Open [http://localhost:3000](http://localhost:3000) (redirects to `/login`).

---

## Privacy, Security & Clinical Rules

- **No invented clinical thresholds:** UI code must never hardcode unapproved medical thresholds.
- **No real patient data:** Only fictional synthetic data may be used during development/demos.
- **No `localStorage` tokens:** Auth uses HTTP-only HMAC-signed cookies verified on the server.
- **No browser-side AI keys:** Gemini integration will reside solely behind a server-side FastAPI privacy gate in Phase 6.
- **RBAC boundary:** Frontend guards improve UX only; backend authorization enforces role and PHC/village scope in Phase 5+.
