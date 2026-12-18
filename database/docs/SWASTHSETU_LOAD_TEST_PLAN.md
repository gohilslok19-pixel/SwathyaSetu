# SwasthSetu — Load Test Plan (Phase G)

> **Benchmark Disclaimer:** The target scenario below (10,000 ASHA workers × 20 screening visits/day = 200,000 visits/day) is an **architectural planning assumption**, not a measured capacity claim. Do not run full-scale load tests against shared free-tier databases.

---

## 1. Hypothetical Planning Scenario

- **Simulated Daily Volume:** 200,000 screening visits/day across 10,000 workers (~2.3 visits/sec average; ~25–50 writes/sec peak morning/evening sync bursts).
- **Concurrent Read Mix:** Doctor Triage Queue (`idx_referrals_triage_queue`), Patient Visit History (`idx_health_visits_patient_recorded`), Supervisor Village Coverage (`village_coverage_snapshots` + Redis cache).
- **Background Work:** Periodic coverage snapshot refresh and aggregate report jobs (`report_jobs` via `SKIP LOCKED`).

---

## 2. Test Harness & Execution Steps

A representative synthetic read workload is provided at [load-test-pgbench.sql](file:///c:/Users/Slok%20Nilesh%20Gohil/OneDrive/Desktop/Projects/Intership/SwathyaSetu/database/scripts/load-test-pgbench.sql).

```bash
# Run against an isolated non-production database seeded with synthetic data ONLY:
pgbench -n -f database/scripts/load-test-pgbench.sql -c 10 -j 2 -T 60 "$DATABASE_DIRECT_URL"
```

---

## 3. Metrics to Record During Execution

| Metric | Target Recording Field | Measured Result |
| --- | --- | --- |
| Throughput (TPS / RPS) | Measured via `pgbench` / HTTP harness | *Pending execution* |
| Latency (avg / p95 / p99) | Measured per query & API route | *Pending execution* |
| Pool Saturation | Active vs idle `pg.Pool` connections | *Pending execution* |
| `EXPLAIN ANALYZE` | Index usage confirmation on triage & visit queries | *Pending execution* |
| Error / Lock Contention Rate | Deadlocks, `57014` timeouts, `409` conflicts | *Pending execution* |

---

## 4. Future Scaling Path (Enable Only When Measured Workload Requires It)

1. Enable **Redis summary caching** (`RedisCacheService`) for Doctor/Supervisor dashboard aggregates.
2. Add **Supabase read replicas** for heavy analytics/reporting queries.
3. Introduce **monthly/yearly range partitioning** on `health_visits` and `audit_events` only after row volume justifies partition management.
4. Keep backend stateless for horizontal scaling behind transaction pooling.
