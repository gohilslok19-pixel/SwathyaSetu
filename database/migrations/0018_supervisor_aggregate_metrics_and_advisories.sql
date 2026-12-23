-- =============================================================================
-- Migration: 0018_supervisor_aggregate_metrics_and_advisories.sql
-- Purpose:   1) Allow Supervisors to insert advisory_delivery_status rows for
--               ASHAs within their organization so published advisories appear
--               immediately in mobile /bootstrap pulls under strict RLS.
--            2) Provide safe, strictly de-identified SECURITY DEFINER aggregate
--               functions for Supervisor dashboards (no raw patient PII rows).
-- =============================================================================

BEGIN;

-- 1. Allow Supervisors to enqueue advisory_delivery_status for org workers
DROP POLICY IF EXISTS p_advisory_delivery_insert ON advisory_delivery_status;
CREATE POLICY p_advisory_delivery_insert ON advisory_delivery_status
  FOR INSERT WITH CHECK (
    app_has_role('SYSTEM_ADMIN')
    OR (app_has_role('SUPERVISOR') AND app_user_in_supervisor_org(recipient_user_id))
  );

-- 2. Strictly de-identified per-village aggregate metrics (never returns patient IDs/names)
CREATE OR REPLACE FUNCTION app_get_supervisor_village_metrics()
RETURNS TABLE (
  village_id UUID,
  asha_count INTEGER,
  total_households INTEGER,
  screened_households INTEGER,
  visits_7d INTEGER,
  green_count INTEGER,
  amber_count INTEGER,
  orange_count INTEGER,
  red_count INTEGER,
  open_tasks_count INTEGER,
  last_data_at TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT (
    public.app_has_role('SYSTEM_ADMIN')
    OR public.app_has_role('SUPERVISOR')
    OR public.app_has_role('DOCTOR')
  ) THEN
    RAISE EXCEPTION 'Unauthorized role for supervisor village aggregate metrics';
  END IF;

  RETURN QUERY
  SELECT
    v.id AS village_id,
    GREATEST(
      (
        SELECT COUNT(DISTINCT uva.user_id)::INTEGER
        FROM public.user_village_assignments uva
        JOIN public.asha_worker_profiles awp ON awp.user_id = uva.user_id
        WHERE uva.village_id = v.id
          AND uva.is_active = true
      ),
      1
    ) AS asha_count,
    (
      SELECT COUNT(*)::INTEGER
      FROM public.households h
      WHERE h.village_id = v.id
        AND h.record_status = 'ACTIVE'
    ) AS total_households,
    (
      SELECT COUNT(DISTINCT hv.household_id)::INTEGER
      FROM public.health_visits hv
      WHERE hv.village_id = v.id
        AND hv.record_status = 'ACTIVE'
    ) AS screened_households,
    (
      SELECT COUNT(*)::INTEGER
      FROM public.health_visits hv
      WHERE hv.village_id = v.id
        AND hv.record_status = 'ACTIVE'
        AND hv.recorded_at >= now() - INTERVAL '7 days'
    ) AS visits_7d,
    (
      SELECT COUNT(*)::INTEGER
      FROM public.risk_evaluations re
      JOIN public.health_visits hv ON hv.id = re.visit_id
      WHERE hv.village_id = v.id
        AND hv.record_status = 'ACTIVE'
        AND COALESCE(
          re.screening_risk_level,
          CASE re.risk_category
            WHEN 'CRITICAL' THEN 'RED'
            WHEN 'WARNING' THEN 'AMBER'
            ELSE 'GREEN'
          END
        ) = 'GREEN'
    ) AS green_count,
    (
      SELECT COUNT(*)::INTEGER
      FROM public.risk_evaluations re
      JOIN public.health_visits hv ON hv.id = re.visit_id
      WHERE hv.village_id = v.id
        AND hv.record_status = 'ACTIVE'
        AND COALESCE(
          re.screening_risk_level,
          CASE re.risk_category
            WHEN 'CRITICAL' THEN 'RED'
            WHEN 'WARNING' THEN 'AMBER'
            ELSE 'GREEN'
          END
        ) = 'AMBER'
    ) AS amber_count,
    (
      SELECT COUNT(*)::INTEGER
      FROM public.risk_evaluations re
      JOIN public.health_visits hv ON hv.id = re.visit_id
      WHERE hv.village_id = v.id
        AND hv.record_status = 'ACTIVE'
        AND COALESCE(
          re.screening_risk_level,
          CASE re.risk_category
            WHEN 'CRITICAL' THEN 'RED'
            WHEN 'WARNING' THEN 'AMBER'
            ELSE 'GREEN'
          END
        ) = 'ORANGE'
    ) AS orange_count,
    (
      SELECT COUNT(*)::INTEGER
      FROM public.risk_evaluations re
      JOIN public.health_visits hv ON hv.id = re.visit_id
      WHERE hv.village_id = v.id
        AND hv.record_status = 'ACTIVE'
        AND COALESCE(
          re.screening_risk_level,
          CASE re.risk_category
            WHEN 'CRITICAL' THEN 'RED'
            WHEN 'WARNING' THEN 'AMBER'
            ELSE 'GREEN'
          END
        ) = 'RED'
    ) AS red_count,
    (
      SELECT COUNT(*)::INTEGER
      FROM public.response_tasks rt
      WHERE rt.village_id = v.id
        AND rt.status IN ('NEW', 'ASSIGNED', 'IN_PROGRESS')
    ) AS open_tasks_count,
    (
      SELECT MAX(hv.server_received_at)
      FROM public.health_visits hv
      WHERE hv.village_id = v.id
    ) AS last_data_at
  FROM public.villages v
  WHERE v.status = 'ACTIVE'
    AND public.app_can_access_village(v.id);
END;
$$;

-- 3. Strictly de-identified per-ASHA activity metrics for Supervisor monitoring
CREATE OR REPLACE FUNCTION app_get_supervisor_asha_metrics()
RETURNS TABLE (
  user_id UUID,
  primary_village_id UUID,
  primary_village_name VARCHAR(160),
  visits_7d INTEGER,
  high_risk_count INTEGER,
  total_households INTEGER,
  screened_households INTEGER,
  last_sync_at TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT (
    public.app_has_role('SYSTEM_ADMIN')
    OR public.app_has_role('SUPERVISOR')
    OR public.app_has_role('DOCTOR')
  ) THEN
    RAISE EXCEPTION 'Unauthorized role for ASHA activity metrics';
  END IF;

  RETURN QUERY
  SELECT
    u.id AS user_id,
    pv.village_id AS primary_village_id,
    pv.village_name AS primary_village_name,
    (
      SELECT COUNT(*)::INTEGER
      FROM public.health_visits hv
      WHERE hv.asha_worker_id = u.id
        AND hv.record_status = 'ACTIVE'
        AND hv.recorded_at >= now() - INTERVAL '7 days'
    ) AS visits_7d,
    (
      SELECT COUNT(*)::INTEGER
      FROM public.risk_evaluations re
      JOIN public.health_visits hv ON hv.id = re.visit_id
      WHERE hv.asha_worker_id = u.id
        AND hv.record_status = 'ACTIVE'
        AND COALESCE(
          re.screening_risk_level,
          CASE re.risk_category
            WHEN 'CRITICAL' THEN 'RED'
            WHEN 'WARNING' THEN 'AMBER'
            ELSE 'GREEN'
          END
        ) IN ('RED', 'ORANGE')
    ) AS high_risk_count,
    COALESCE((
      SELECT COUNT(*)::INTEGER
      FROM public.households h
      WHERE h.village_id = pv.village_id
        AND h.record_status = 'ACTIVE'
    ), 0) AS total_households,
    COALESCE((
      SELECT COUNT(DISTINCT hv.household_id)::INTEGER
      FROM public.health_visits hv
      WHERE hv.village_id = pv.village_id
        AND hv.record_status = 'ACTIVE'
    ), 0) AS screened_households,
    COALESCE(
      (SELECT MAX(sb.received_at) FROM public.sync_batches sb WHERE sb.user_id = u.id),
      (SELECT MAX(hv.server_received_at) FROM public.health_visits hv WHERE hv.asha_worker_id = u.id),
      awp.last_sync_at
    ) AS last_sync_at
  FROM public.users u
  JOIN public.asha_worker_profiles awp ON awp.user_id = u.id
  LEFT JOIN LATERAL (
    SELECT v.id AS village_id, v.name AS village_name
    FROM public.user_village_assignments uva
    JOIN public.villages v ON v.id = uva.village_id
    WHERE uva.user_id = u.id
      AND uva.is_active = true
      AND public.app_can_access_village(v.id)
    ORDER BY uva.is_primary DESC, v.name ASC
    LIMIT 1
  ) pv ON true
  WHERE public.app_has_role('SYSTEM_ADMIN')
     OR public.app_can_access_phc(awp.primary_phc_id);
END;
$$;

REVOKE ALL ON FUNCTION app_get_supervisor_village_metrics() FROM PUBLIC;
REVOKE ALL ON FUNCTION app_get_supervisor_asha_metrics() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_get_supervisor_village_metrics() TO swasthsetu_app;
GRANT EXECUTE ON FUNCTION app_get_supervisor_asha_metrics() TO swasthsetu_app;

INSERT INTO schema_migrations (version, description)
VALUES ('0018', 'Add advisory_delivery_status insert RLS and de-identified supervisor aggregate functions')
ON CONFLICT (version) DO NOTHING;

COMMIT;
