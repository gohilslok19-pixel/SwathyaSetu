# SwasthSetu Website Backend

Per the SwasthSetu modular monolith architecture (`rules.md` & `SWASTHSETU_MASTER_CONTEXT.md`), the Website and Mobile App share a **single unified Express + TypeScript backend** (`../../app/backend/`) plus Next.js BFF server routes (`../frontend/src/app/api/*`).

Rather than duplicating backend source code and creating competing business logic or RBAC boundaries, this folder acts as the clean **Website Backend entrypoint**:
- `npm --prefix website/backend run build` → builds `@swasthsetu/backend`
- `npm --prefix website/backend run start` → starts the API server (`server.js`) connected to Supabase PostgreSQL, Upstash Redis TLS, and `website/ai-analyzer`
- `npm --prefix website/backend test` → runs the backend verification suite
