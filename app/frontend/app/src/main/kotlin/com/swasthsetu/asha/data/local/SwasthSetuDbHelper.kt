package com.swasthsetu.asha.data.local

import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper

class SwasthSetuDbHelper(context: Context) :
  SQLiteOpenHelper(context, DB_NAME, null, DB_VERSION) {

  override fun onConfigure(db: SQLiteDatabase) {
    super.onConfigure(db)
    db.setForeignKeyConstraintsEnabled(true)
  }

  override fun onCreate(db: SQLiteDatabase) {
    db.execSQL(
      """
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
      )
      """.trimIndent()
    )

    db.execSQL(
      """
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
        data_source_mode TEXT NOT NULL DEFAULT 'API',
        sync_api_url TEXT NOT NULL DEFAULT 'http://10.0.2.2:4000',
        simulate_sync_failure INTEGER NOT NULL DEFAULT 0,
        voice_input_enabled INTEGER NOT NULL DEFAULT 1,
        last_synced_at TEXT
      )
      """.trimIndent()
    )

    db.execSQL(
      """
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
      )
      """.trimIndent()
    )

    db.execSQL(
      """
      CREATE TABLE IF NOT EXISTS patients (
        id TEXT PRIMARY KEY,
        family_id TEXT NOT NULL REFERENCES families(id) ON DELETE CASCADE,
        village_id TEXT NOT NULL,
        village_name TEXT NOT NULL,
        house_number TEXT NOT NULL,
        full_name TEXT NOT NULL,
        age_years INTEGER NOT NULL,
        age_months INTEGER,
        gender TEXT NOT NULL,
        categories_json TEXT NOT NULL,
        is_pregnant INTEGER NOT NULL DEFAULT 0,
        gestation_weeks INTEGER,
        date_of_birth TEXT,
        height_cm REAL,
        pregnancy_status TEXT NOT NULL DEFAULT 'NONE',
        age_estimated INTEGER NOT NULL DEFAULT 0,
        risk_level TEXT NOT NULL DEFAULT 'NORMAL',
        referral_status TEXT NOT NULL DEFAULT 'NEW',
        latest_reason TEXT,
        asha_name TEXT NOT NULL,
        last_visit_at TEXT,
        next_follow_up_at TEXT,
        follow_up_note TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        sync_status TEXT NOT NULL DEFAULT 'LOCAL_ONLY',
        photo_path TEXT
      )
      """.trimIndent()
    )

    // Append-only visit log: clinical measurements are immutable once inserted locally.
    db.execSQL(
      """
      CREATE TABLE IF NOT EXISTS visits (
        id TEXT PRIMARY KEY,
        patient_id TEXT NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
        patient_name TEXT NOT NULL,
        village_id TEXT NOT NULL,
        recorded_by TEXT NOT NULL,
        device_id TEXT NOT NULL,
        visit_type TEXT NOT NULL,
        bp_systolic INTEGER,
        bp_diastolic INTEGER,
        blood_sugar_rbs INTEGER,
        temperature_f REAL,
        spo2 INTEGER,
        hemoglobin REAL,
        respiratory_rate INTEGER,
        watery_stools_24h INTEGER,
        symptoms_json TEXT NOT NULL,
        notes TEXT,
        risk_level TEXT NOT NULL,
        risk_score REAL NOT NULL,
        risk_reasons_json TEXT NOT NULL,
        rule_version TEXT NOT NULL,
        rule_checksum TEXT,
        screening_risk_level TEXT,
        age_group TEXT,
        activity_context_json TEXT,
        repeat_measurement_json TEXT,
        stale_rule_warning INTEGER NOT NULL DEFAULT 0,
        explanation_json TEXT,
        recorded_at TEXT NOT NULL,
        sync_status TEXT NOT NULL DEFAULT 'LOCAL_ONLY',
        last_sync_error TEXT,
        retry_count INTEGER NOT NULL DEFAULT 0
      )
      """.trimIndent()
    )

    db.execSQL(
      """
      CREATE TABLE IF NOT EXISTS advisories (
        id TEXT PRIMARY KEY,
        advisory_type TEXT NOT NULL,
        title TEXT NOT NULL,
        title_hi TEXT NOT NULL,
        message TEXT NOT NULL,
        message_hi TEXT NOT NULL,
        author_name TEXT NOT NULL,
        author_role TEXT NOT NULL,
        patient_id TEXT,
        village_name TEXT NOT NULL,
        is_high_priority INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        expires_at TEXT,
        is_read INTEGER NOT NULL DEFAULT 0
      )
      """.trimIndent()
    )

    db.execSQL(
      """
      CREATE TABLE IF NOT EXISTS user_pins (
        user_id TEXT PRIMARY KEY,
        pin_salt TEXT NOT NULL,
        pin_hash TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
      """.trimIndent()
    )

    db.execSQL(
      """
      CREATE TABLE IF NOT EXISTS sync_queue (
        id TEXT PRIMARY KEY,
        record_type TEXT NOT NULL,
        record_id TEXT NOT NULL,
        title TEXT NOT NULL,
        subtitle TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'PENDING_SYNC',
        attempt_count INTEGER NOT NULL DEFAULT 0,
        last_error TEXT,
        next_retry_at_ms INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
      """.trimIndent()
    )

    db.execSQL(
      """
      CREATE TABLE IF NOT EXISTS rule_bundles (
        version TEXT PRIMARY KEY,
        checksum_sha256 TEXT NOT NULL,
        status TEXT NOT NULL,
        threshold_review_status TEXT NOT NULL,
        rules_json TEXT NOT NULL,
        synced_at TEXT NOT NULL,
        is_active INTEGER NOT NULL DEFAULT 0
      )
      """.trimIndent()
    )

    db.execSQL(
      """
      CREATE TABLE IF NOT EXISTS evaluation_audit_log (
        id TEXT PRIMARY KEY,
        visit_id TEXT NOT NULL,
        patient_id TEXT NOT NULL,
        age_group TEXT NOT NULL,
        screening_risk_level TEXT NOT NULL,
        rule_version TEXT NOT NULL,
        rule_checksum TEXT NOT NULL,
        stale_rule_warning INTEGER NOT NULL DEFAULT 0,
        explanation_json TEXT NOT NULL,
        evaluated_at TEXT NOT NULL
      )
      """.trimIndent()
    )

    db.execSQL("CREATE INDEX IF NOT EXISTS idx_patients_family ON patients(family_id)")
    db.execSQL("CREATE INDEX IF NOT EXISTS idx_patients_risk ON patients(risk_level)")
    db.execSQL("CREATE INDEX IF NOT EXISTS idx_visits_patient ON visits(patient_id, recorded_at)")
    db.execSQL("CREATE INDEX IF NOT EXISTS idx_sync_queue_status ON sync_queue(status)")
    db.execSQL("CREATE INDEX IF NOT EXISTS idx_eval_audit_visit ON evaluation_audit_log(visit_id)")

    SeedDataFactory.seedIfEmpty(db)
  }

  override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
    if (oldVersion < 2) {
      db.execSQL("ALTER TABLE patients ADD COLUMN date_of_birth TEXT")
      db.execSQL("ALTER TABLE patients ADD COLUMN height_cm REAL")
      db.execSQL("ALTER TABLE patients ADD COLUMN pregnancy_status TEXT NOT NULL DEFAULT 'NONE'")
      db.execSQL("ALTER TABLE patients ADD COLUMN age_estimated INTEGER NOT NULL DEFAULT 0")
      db.execSQL("ALTER TABLE visits ADD COLUMN rule_checksum TEXT")
      db.execSQL("ALTER TABLE visits ADD COLUMN screening_risk_level TEXT")
      db.execSQL("ALTER TABLE visits ADD COLUMN age_group TEXT")
      db.execSQL("ALTER TABLE visits ADD COLUMN activity_context_json TEXT")
      db.execSQL("ALTER TABLE visits ADD COLUMN repeat_measurement_json TEXT")
      db.execSQL("ALTER TABLE visits ADD COLUMN stale_rule_warning INTEGER NOT NULL DEFAULT 0")
      db.execSQL("ALTER TABLE visits ADD COLUMN explanation_json TEXT")
      db.execSQL(
        """
        CREATE TABLE IF NOT EXISTS rule_bundles (
          version TEXT PRIMARY KEY,
          checksum_sha256 TEXT NOT NULL,
          status TEXT NOT NULL,
          threshold_review_status TEXT NOT NULL,
          rules_json TEXT NOT NULL,
          synced_at TEXT NOT NULL,
          is_active INTEGER NOT NULL DEFAULT 0
        )
        """.trimIndent()
      )
      db.execSQL(
        """
        CREATE TABLE IF NOT EXISTS evaluation_audit_log (
          id TEXT PRIMARY KEY,
          visit_id TEXT NOT NULL,
          patient_id TEXT NOT NULL,
          age_group TEXT NOT NULL,
          screening_risk_level TEXT NOT NULL,
          rule_version TEXT NOT NULL,
          rule_checksum TEXT NOT NULL,
          stale_rule_warning INTEGER NOT NULL DEFAULT 0,
          explanation_json TEXT NOT NULL,
          evaluated_at TEXT NOT NULL
        )
        """.trimIndent()
      )
      db.execSQL("CREATE INDEX IF NOT EXISTS idx_eval_audit_visit ON evaluation_audit_log(visit_id)")
    }
    if (oldVersion < 3) {
      runCatching { db.execSQL("ALTER TABLE families ADD COLUMN photo_path TEXT") }
      runCatching { db.execSQL("ALTER TABLE patients ADD COLUMN photo_path TEXT") }
      db.execSQL(
        """
        CREATE TABLE IF NOT EXISTS user_pins (
          user_id TEXT PRIMARY KEY,
          pin_salt TEXT NOT NULL,
          pin_hash TEXT NOT NULL,
          updated_at TEXT NOT NULL
        )
        """.trimIndent()
      )
      runCatching {
        db.execSQL(
          """
          INSERT OR IGNORE INTO user_pins (user_id, pin_salt, pin_hash, updated_at)
          SELECT active_user_id, pin_salt, pin_hash, 'migrated'
          FROM auth_state
          WHERE id = 1 AND active_user_id IS NOT NULL AND pin_salt IS NOT NULL AND pin_hash IS NOT NULL
          """.trimIndent()
        )
      }
    }
    if (oldVersion < 4) {
      runCatching { db.execSQL("ALTER TABLE families ADD COLUMN photo_path TEXT") }
      runCatching { db.execSQL("ALTER TABLE patients ADD COLUMN photo_path TEXT") }
    }
    if (oldVersion < 5) {
      runCatching {
        db.execSQL(
          "UPDATE users SET worker_code = 'ASHA-DEMO-01', email = 'asha.kavita@swasthsetu.demo', full_name = 'Kavita Demo Worker', village_id = '00000000-0000-4000-9000-000000000020', village_name = 'Devpur Demo Village', phc_name = 'PHC Devpur Demo' WHERE id = '00000000-0000-4000-8000-000000000301'"
        )
        db.execSQL(
          "UPDATE auth_state SET device_id = '22222222-2222-4222-8222-222222222600', data_source_mode = 'API' WHERE id = 1"
        )
        db.execSQL(
          "UPDATE families SET village_id = '00000000-0000-4000-9000-000000000020', village_name = 'Devpur Demo Village' WHERE village_id = 'vil-rampur' OR village_id LIKE 'vil-%'"
        )
        db.execSQL(
          "UPDATE patients SET village_id = '00000000-0000-4000-9000-000000000020', village_name = 'Devpur Demo Village', asha_name = 'Kavita Demo Worker' WHERE village_id = 'vil-rampur' OR village_id LIKE 'vil-%'"
        )
        db.execSQL(
          "UPDATE visits SET village_id = '00000000-0000-4000-9000-000000000020', device_id = '22222222-2222-4222-8222-222222222600' WHERE village_id = 'vil-rampur' OR village_id LIKE 'vil-%'"
        )
      }
    }
  }

  companion object {
    const val DB_NAME = "swasthsetu_offline.db"
    const val DB_VERSION = 5
  }
}
