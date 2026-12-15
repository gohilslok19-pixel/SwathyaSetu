# SwasthSetu Web Portal (`Testing_Website`)

Standalone Next.js 15 + React 19 + TypeScript + Tailwind CSS frontend for the **SwasthSetu** PHC Doctor Clinical Portal and Block Supervisor Operations Portal.

## Included in This Repository
- `src/` — Role-isolated Doctor (`/doctor/*`), Supervisor (`/supervisor/*`), and shared split-screen `/login` portals with HTTP-only HMAC session cookies and middleware RBAC guards.
- `public/images/login-hero.jpg` — Local illustration asset for the login experience.
- `tests/` — Unit tests verifying RBAC permission boundaries, session token signing/tamper checks, and `portalService` role isolation.
- `shared/` — `API_CONTRACT.md`, `risk-rules.json`, and shared TypeScript schema for connecting to `sync-api` and `ai-api`.
- `docs/` — Product architecture (`design.md`), privacy/AI/clinical safety rules (`rules.md`), and master context.
- `.env.example` — Environment variable template (safe placeholders only).

## Quick Start (Local Demo Mode)

```bash
npm install
npm run dev
```

Open `http://localhost:3000/login` in your browser. (`npm run dev` works out-of-the-box with built-in mock fixtures and a dev-only session secret — copying `.env.example` to `.env.local` is optional for local preview.)

> **Note for Production (`npm run build && npm run start`):** Production mode intentionally fails closed unless `SESSION_SECRET` (16+ characters) is set in `.env.local`. Copy `.env.example` to `.env.local` and uncomment/set `SESSION_SECRET` before running `npm run start`.

### Development Demo Accounts (`NEXT_PUBLIC_DATA_MODE=mock`)
- **PHC Medical Officer (`DOCTOR`):** `doctor@swasthsetu.demo` / `DemoDoctor#2026`
- **Block Supervisor (`SUPERVISOR`):** `supervisor@swasthsetu.demo` / `DemoSupervisor#2026`

*(Demo credentials exist solely for local synthetic testing; replace `SESSION_SECRET` and connect backend auth before production.)*

## Connecting to Backend (`sync-api`)
In `.env.local`, set:
```env
NEXT_PUBLIC_DATA_MODE=api
NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/api/v1
SESSION_SECRET=<strong-random-server-secret>
```
See [`shared/API_CONTRACT.md`](./shared/API_CONTRACT.md) for endpoint contracts.

## Verification Scripts

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```
