-- Canonical reference snapshot of SwasthSetu Android SQLite schema (DB_VERSION = 4)
-- Authoritative runtime DDL lives in:
-- app/frontend/app/src/main/kotlin/com/swasthsetu/asha/data/local/SwasthSetuDbHelper.kt

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  worker_code TEXT NOT NULL,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL,
  village_id TEXT NOT NULL,
  village_name TEXT NOT NULL,
  phc_name TEXT NOT NULL,
  phc_phone TEXT NOT NULL,
  is_demo_user INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS auth_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  active_user_id TEXT,
  device_id TEXT NOT NULL,
  session_token TEXT,
  pin_salt TEXT,
  pin_hash TEXT,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until_ms INTEGER NOT NULL DEFAULT 0,
  last_active_ms INTEGER NOT NULL DEFAULT 0,
  language_code TEXT NOT NULL DEFAULT 'en',
  data_source_mode TEXT NOT NULL DEFAULT 'MOCK',
  sync_api_url TEXT NOT NULL DEFAULT 'http://10.0.2.2:4000',
  simulate_sync_failure INTEGER NOT NULL DEFAULT 0,
  voice_input_enabled INTEGER NOT NULL DEFAULT 1,
  last_synced_at TEXT
);

CREATE TABLE IF NOT EXISTS families (
  id TEXT PRIMARY KEY,
  household_code TEXT NOT NULL UNIQUE,
  village_id TEXT NOT NULL,
  village_name TEXT NOT NULL,
  head_name TEXT NOT NULL,
  house_number TEXT NOT NULL,
  locality TEXT NOT NULL,
  phone TEXT,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  sync_status TEXT NOT NULL DEFAULT 'LOCAL_ONLY',
  photo_path TEXT
);
