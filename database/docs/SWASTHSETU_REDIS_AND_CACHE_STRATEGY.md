# SwasthSetu — Redis and Cache Strategy (Phase F)

## 1. Architectural Role of Redis

- **Optional & Non-Authoritative:** PostgreSQL is the sole authoritative store for patient records, screening visits, referrals, risk evaluations, and audit events.
- **Zero Single Point of Failure:** `RedisCacheService` (`database/data-layer/src/cache/redisCacheService.ts`) works with `driver = null` in local development and fails open to PostgreSQL if Redis times out or disconnects.

---

## 2. Cache Key Conventions & TTL Policy

| Key Pattern | Helper | Default TTL | Contents |
| --- | --- | --- | --- |
| `swasthsetu:dashboard:doctor:{scope}:{date}` | `CacheKeys.doctorDashboard` | `120s` | Aggregate counts only |
| `swasthsetu:dashboard:supervisor:{scope}:{date}` | `CacheKeys.supervisorDashboard` | `120s` | Aggregate block/village KPIs |
| `swasthsetu:village:summary:{villageId}:{date}` | `CacheKeys.villageSummary` | `180s` | De-identified village screening totals |
| `swasthsetu:user:permissions:{userId}` | `CacheKeys.userPermissions` | `300s` | Role/scope summary (invalidate on assignment change) |
| `swasthsetu:analytics:coverage:{scope}:{period}` | `CacheKeys.coverageAnalytics` | `600s` | Aggregate coverage percentages |

---

## 3. Safety Guardrails

1. **No Raw Patient Caching:** `RedisCacheService.formatKey()` rejects `patient:`, `member:`, and `visit_note:` prefixes by default.
2. **Bounded Payloads & Timeouts:** Payloads larger than `64 KB` are skipped; operations enforce `1500 ms` timeout and `maxRetries = 1`.
3. **Invalidation:** Whenever `user_role_assignments`, `user_phc_assignments`, or `user_village_assignments` changes, call `cache.delete(CacheKeys.userPermissions(userId))`.
4. **Rate Limiting:** `incrementRateLimit()` degrades gracefully (`allowed: true, degraded: true`) if Redis is unavailable so emergency screening/sync is never blocked by cache outages.
