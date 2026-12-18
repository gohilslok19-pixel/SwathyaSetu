-- =============================================================================
-- Synthetic Load Test Workload (pgbench custom script)
-- Purpose: Simulates read-heavy triage queue & village coverage queries against
--          an isolated test database seeded with synthetic data ONLY.
--          Never run against production or free-tier instances without sizing.
-- =============================================================================

\set phc_id '00000000-0000-4000-9000-000000000010'
\set village_id '00000000-0000-4000-9000-000000000020'

-- Doctor Triage Queue read (paginated)
SELECT id, patient_id, severity, status, created_at
FROM referrals
WHERE assigned_phc_id = :'phc_id'::uuid
  AND status IN ('NEW', 'REVIEWED')
ORDER BY
  CASE severity WHEN 'CRITICAL' THEN 1 WHEN 'WARNING' THEN 2 ELSE 3 END ASC,
  created_at DESC
LIMIT 20;

-- Village screening summary read
SELECT village_id, COUNT(*) AS visit_count
FROM health_visits
WHERE village_id = :'village_id'::uuid
  AND recorded_at >= now() - interval '30 days'
GROUP BY village_id;
