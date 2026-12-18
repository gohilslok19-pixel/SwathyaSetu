-- =============================================================================
-- Migration: 0001_extensions_and_enums.sql
-- Purpose:   Initialize PostgreSQL extensions, migration tracking, shared UTC
--            timestamp trigger helper, and controlled domain enumerations.
-- =============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Track sequentially applied SQL migrations
CREATE TABLE IF NOT EXISTS schema_migrations (
  version VARCHAR(64) PRIMARY KEY,
  description TEXT NOT NULL,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Shared trigger helper to keep updated_at UTC timestamps accurate
CREATE OR REPLACE FUNCTION set_updated_at_utc()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- Controlled domain enumerations
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'account_status') THEN
    CREATE TYPE account_status AS ENUM ('ACTIVE', 'INACTIVE', 'SUSPENDED', 'ARCHIVED');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'record_status') THEN
    CREATE TYPE record_status AS ENUM ('ACTIVE', 'ARCHIVED', 'CORRECTED', 'VOIDED_CORRECTION');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'risk_level') THEN
    CREATE TYPE risk_level AS ENUM ('NORMAL', 'WARNING', 'CRITICAL');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'evaluation_source') THEN
    CREATE TYPE evaluation_source AS ENUM ('LOCAL_DEVICE', 'SERVER');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'evaluation_review_status') THEN
    CREATE TYPE evaluation_review_status AS ENUM ('UNREVIEWED', 'CONFIRMED', 'OVERRIDDEN');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'referral_status') THEN
    CREATE TYPE referral_status AS ENUM (
      'NEW',
      'REVIEWED',
      'REFERRED',
      'TREATED',
      'NEEDS_FOLLOW_UP',
      'CANCELLED',
      'CLOSED'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'priority_level') THEN
    CREATE TYPE priority_level AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'URGENT');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'assignment_status') THEN
    CREATE TYPE assignment_status AS ENUM ('PENDING', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'response_task_type') THEN
    CREATE TYPE response_task_type AS ENUM (
      'DOCTOR_ASSIGNMENT',
      'MEDICAL_CAMP',
      'ADDITIONAL_SCREENING',
      'PHC_ESCALATION',
      'WATER_TESTING_REQUEST',
      'HEALTH_RESOURCE_COORDINATION',
      'CUSTOM_TASK'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'response_task_status') THEN
    CREATE TYPE response_task_status AS ENUM ('NEW', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'sync_batch_status') THEN
    CREATE TYPE sync_batch_status AS ENUM ('RECEIVED', 'PROCESSING', 'COMPLETED', 'PARTIAL_SUCCESS', 'FAILED');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'sync_item_status') THEN
    CREATE TYPE sync_item_status AS ENUM (
      'PENDING',
      'PROCESSING',
      'ACCEPTED',
      'REJECTED',
      'CONFLICT',
      'RETRYABLE_ERROR'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'outbreak_verification_status') THEN
    CREATE TYPE outbreak_verification_status AS ENUM ('PENDING_REVIEW', 'CONFIRMED', 'FALSE_ALARM');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'job_status') THEN
    CREATE TYPE job_status AS ENUM ('QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED', 'DEAD_LETTER');
  END IF;
END
$$;

INSERT INTO schema_migrations (version, description)
VALUES ('0001', 'Initialize pgcrypto extension, migration tracker, and controlled enums')
ON CONFLICT (version) DO NOTHING;

COMMIT;
