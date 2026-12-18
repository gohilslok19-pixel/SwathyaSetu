-- =============================================================================
-- Migration: 0002_org_and_access.sql
-- Purpose:   Organization hierarchy, PHCs, villages, users, RBAC roles,
--            permissions, area assignments, and role-specific profiles.
-- Tables (1-13):
--   1. organizations          2. phcs                  3. villages
--   4. users                  5. roles                 6. permissions
--   7. role_permissions       8. user_role_assignments 9. user_phc_assignments
--  10. user_village_assignments 11. asha_worker_profiles
--  12. doctor_profiles       13. supervisor_profiles
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  org_type VARCHAR(48) NOT NULL CHECK (org_type IN ('STATE_HEALTH', 'DISTRICT', 'BLOCK', 'NGO_PARTNER')),
  state_name VARCHAR(80) NOT NULL,
  district_name VARCHAR(80) NOT NULL,
  status account_status NOT NULL DEFAULT 'ACTIVE',
  is_synthetic BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS phcs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  code VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  block_name VARCHAR(100) NOT NULL,
  contact_phone VARCHAR(24),
  emergency_contact_info TEXT,
  status account_status NOT NULL DEFAULT 'ACTIVE',
  is_synthetic BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS villages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phc_id UUID NOT NULL REFERENCES phcs(id) ON DELETE RESTRICT,
  code VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  gram_panchayat VARCHAR(120),
  estimated_population INTEGER CHECK (estimated_population IS NULL OR estimated_population >= 0),
  estimated_households INTEGER CHECK (estimated_households IS NULL OR estimated_households >= 0),
  status account_status NOT NULL DEFAULT 'ACTIVE',
  is_synthetic BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE,
  username VARCHAR(64) NOT NULL UNIQUE,
  email VARCHAR(255) UNIQUE,
  phone VARCHAR(24),
  full_name VARCHAR(160) NOT NULL,
  password_hash TEXT,
  status account_status NOT NULL DEFAULT 'ACTIVE',
  deactivated_at TIMESTAMPTZ,
  deactivation_reason TEXT,
  is_synthetic BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(48) NOT NULL UNIQUE CHECK (code IN ('DOCTOR', 'SUPERVISOR', 'ASHA_WORKER', 'SYSTEM_ADMIN')),
  name VARCHAR(100) NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(100) NOT NULL UNIQUE,
  resource VARCHAR(64) NOT NULL,
  action VARCHAR(48) NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  granted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE IF NOT EXISTS user_role_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  role_id UUID NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
  assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ,
  UNIQUE (user_id, role_id)
);

CREATE TABLE IF NOT EXISTS user_phc_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  phc_id UUID NOT NULL REFERENCES phcs(id) ON DELETE RESTRICT,
  assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ,
  UNIQUE (user_id, phc_id)
);

CREATE TABLE IF NOT EXISTS user_village_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  village_id UUID NOT NULL REFERENCES villages(id) ON DELETE RESTRICT,
  assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
  is_primary BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ,
  UNIQUE (user_id, village_id)
);

CREATE TABLE IF NOT EXISTS asha_worker_profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE RESTRICT,
  worker_code VARCHAR(64) NOT NULL UNIQUE,
  primary_phc_id UUID NOT NULL REFERENCES phcs(id) ON DELETE RESTRICT,
  preferred_language VARCHAR(16) NOT NULL DEFAULT 'hi' CHECK (preferred_language IN ('hi', 'en', 'mr')),
  pin_verifier_hash TEXT,
  last_sync_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS doctor_profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE RESTRICT,
  medical_registration_code VARCHAR(80),
  designation VARCHAR(120) NOT NULL,
  primary_phc_id UUID NOT NULL REFERENCES phcs(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS supervisor_profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE RESTRICT,
  supervisor_code VARCHAR(64) NOT NULL UNIQUE,
  designation VARCHAR(120) NOT NULL,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Update timestamp triggers
CREATE TRIGGER trg_organizations_updated_at BEFORE UPDATE ON organizations
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_utc();
CREATE TRIGGER trg_phcs_updated_at BEFORE UPDATE ON phcs
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_utc();
CREATE TRIGGER trg_villages_updated_at BEFORE UPDATE ON villages
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_utc();
CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_utc();
CREATE TRIGGER trg_asha_profiles_updated_at BEFORE UPDATE ON asha_worker_profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_utc();
CREATE TRIGGER trg_doctor_profiles_updated_at BEFORE UPDATE ON doctor_profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_utc();
CREATE TRIGGER trg_supervisor_profiles_updated_at BEFORE UPDATE ON supervisor_profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_utc();

INSERT INTO schema_migrations (version, description)
VALUES ('0002', 'Create organization, PHC, village, user, RBAC, and profile tables')
ON CONFLICT (version) DO NOTHING;

COMMIT;
