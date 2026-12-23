package com.swasthsetu.asha.data.local

import android.content.ContentValues
import android.content.Context
import android.database.Cursor
import android.database.sqlite.SQLiteDatabase
import com.swasthsetu.asha.data.model.AdvisoryItem
import com.swasthsetu.asha.data.model.AdvisoryType
import com.swasthsetu.asha.data.model.AppLanguage
import com.swasthsetu.asha.data.model.DailyVisitCount
import com.swasthsetu.asha.data.model.DashboardSnapshot
import com.swasthsetu.asha.data.model.DataSourceMode
import com.swasthsetu.asha.data.model.FollowUpBucket
import com.swasthsetu.asha.data.model.FollowUpItem
import com.swasthsetu.asha.data.model.Gender
import com.swasthsetu.asha.data.model.HealthVisit
import com.swasthsetu.asha.data.model.Household
import com.swasthsetu.asha.data.model.Patient
import com.swasthsetu.asha.data.model.PatientCategory
import com.swasthsetu.asha.data.model.PatientDetailSnapshot
import com.swasthsetu.asha.data.model.PerformanceMetrics
import com.swasthsetu.asha.data.model.ReferralStatus
import com.swasthsetu.asha.data.model.RiskLevel
import com.swasthsetu.asha.data.model.SyncActivityItem
import com.swasthsetu.asha.data.model.SyncStatus
import com.swasthsetu.asha.data.model.SyncSummary
import com.swasthsetu.asha.data.model.UserProfile
import com.swasthsetu.asha.domain.risk.AgeAwareEvaluationResult
import com.swasthsetu.asha.domain.risk.AgeScreeningRuleSetBundle
import com.swasthsetu.asha.domain.risk.RiskEvaluationOutput
import com.swasthsetu.asha.security.LockoutState
import com.swasthsetu.asha.security.StoredPinHash
import java.io.File
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import java.util.UUID
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

data class AuthLocalState(
  val activeUser: UserProfile?,
  val deviceId: String,
  val sessionToken: String?,
  val hasPinConfigured: Boolean,
  val pinHash: StoredPinHash?,
  val lockoutState: LockoutState,
  val lastActiveMs: Long,
  val language: AppLanguage,
  val dataSourceMode: DataSourceMode,
  val syncApiUrl: String,
  val simulateSyncFailure: Boolean,
  val voiceInputEnabled: Boolean,
  val lastSyncedAt: String?,
)

class LocalDatabaseRepository(
  private val context: Context,
  private val dbHelper: SwasthSetuDbHelper,
) {
  private val json = Json { ignoreUnknownKeys = true }

  private val readableDb: SQLiteDatabase
    get() = dbHelper.readableDatabase

  private val writableDb: SQLiteDatabase
    get() = dbHelper.writableDatabase

  fun getAuthState(): AuthLocalState {
    val db = readableDb
    db.rawQuery("SELECT * FROM auth_state WHERE id = 1", null).use { c ->
      if (!c.moveToFirst()) {
        return AuthLocalState(
          activeUser = null,
          deviceId = "android-default",
          sessionToken = null,
          hasPinConfigured = false,
          pinHash = null,
          lockoutState = LockoutState(),
          lastActiveMs = 0L,
          language = AppLanguage.EN,
          dataSourceMode = DataSourceMode.MOCK,
          syncApiUrl = "http://10.0.2.2:4000",
          simulateSyncFailure = false,
          voiceInputEnabled = true,
          lastSyncedAt = null,
        )
      }
      val userId = c.getStringOrNull("active_user_id")
      val user = userId?.let { findUserById(it) }
      val salt = c.getStringOrNull("pin_salt")
      val hash = c.getStringOrNull("pin_hash")
      val pinHash = if (salt != null && hash != null) StoredPinHash(salt, hash) else null
      val langCode = c.getStringOrNull("language_code") ?: "en"
      val modeStr = c.getStringOrNull("data_source_mode") ?: "MOCK"
      return AuthLocalState(
        activeUser = user,
        deviceId = c.getStringOrNull("device_id") ?: "android-default",
        sessionToken = c.getStringOrNull("session_token"),
        hasPinConfigured = pinHash != null,
        pinHash = pinHash,
        lockoutState = LockoutState(
          failedAttempts = c.getInt(c.getColumnIndexOrThrow("failed_attempts")),
          lockedUntilEpochMs = c.getLong(c.getColumnIndexOrThrow("locked_until_ms")),
        ),
        lastActiveMs = c.getLong(c.getColumnIndexOrThrow("last_active_ms")),
        language = if (langCode == "hi") AppLanguage.HI else AppLanguage.EN,
        dataSourceMode = if (modeStr == "API") DataSourceMode.API else DataSourceMode.MOCK,
        syncApiUrl = c.getStringOrNull("sync_api_url") ?: "http://10.0.2.2:4000",
        simulateSyncFailure = c.getInt(c.getColumnIndexOrThrow("simulate_sync_failure")) == 1,
        voiceInputEnabled = c.getInt(c.getColumnIndexOrThrow("voice_input_enabled")) == 1,
        lastSyncedAt = c.getStringOrNull("last_synced_at"),
      )
    }
  }

  fun getDefaultDemoUser(): UserProfile =
    findUserById(SeedDataFactory.DEMO_USER_ID)
      ?: UserProfile(
        id = SeedDataFactory.DEMO_USER_ID,
        workerCode = "ASHA-UP-4082",
        email = "meena.asha@swasthsetu.demo",
        fullName = "Meena Kumari",
        role = "ASHA",
        villageId = "vil-rampur",
        villageName = "Rampur",
        phcName = "PHC Mohanlalganj",
        phcPhone = "+91 522 284 1902",
        isDemoUser = true,
      )

  fun saveOnlineSession(user: UserProfile, token: String) {
    writableDb.beginTransaction()
    try {
      writableDb.insertWithOnConflict(
        "users",
        null,
        ContentValues().apply {
          put("id", user.id)
          put("worker_code", user.workerCode)
          put("email", user.email)
          put("full_name", user.fullName)
          put("role", user.role)
          put("village_id", user.villageId)
          put("village_name", user.villageName)
          put("phc_name", user.phcName)
          put("phc_phone", user.phcPhone)
          put("is_demo_user", if (user.isDemoUser) 1 else 0)
        },
        SQLiteDatabase.CONFLICT_REPLACE,
      )
      val savedUserPin = findUserPinLocked(writableDb, user.id)
      writableDb.update(
        "auth_state",
        ContentValues().apply {
          put("active_user_id", user.id)
          put("session_token", token)
          if (savedUserPin != null) {
            put("pin_salt", savedUserPin.saltBase64)
            put("pin_hash", savedUserPin.hashBase64)
          } else {
            putNull("pin_salt")
            putNull("pin_hash")
          }
          put("failed_attempts", 0)
          put("locked_until_ms", 0L)
          put("last_active_ms", System.currentTimeMillis())
        },
        "id = 1",
        null,
      )
      writableDb.setTransactionSuccessful()
    } finally {
      writableDb.endTransaction()
    }
  }

  fun savePinHash(pinHash: StoredPinHash) {
    val activeUserId = getAuthState().activeUser?.id
    writableDb.beginTransaction()
    try {
      writableDb.update(
        "auth_state",
        ContentValues().apply {
          put("pin_salt", pinHash.saltBase64)
          put("pin_hash", pinHash.hashBase64)
          put("failed_attempts", 0)
          put("locked_until_ms", 0L)
          put("last_active_ms", System.currentTimeMillis())
        },
        "id = 1",
        null,
      )
      if (!activeUserId.isNullOrBlank()) {
        writableDb.insertWithOnConflict(
          "user_pins",
          null,
          ContentValues().apply {
            put("user_id", activeUserId)
            put("pin_salt", pinHash.saltBase64)
            put("pin_hash", pinHash.hashBase64)
            put("updated_at", Instant.now().toString())
          },
          SQLiteDatabase.CONFLICT_REPLACE,
        )
      }
      writableDb.setTransactionSuccessful()
    } finally {
      writableDb.endTransaction()
    }
  }

  fun clearPinForActiveUser() {
    val activeUserId = getAuthState().activeUser?.id
    writableDb.beginTransaction()
    try {
      if (!activeUserId.isNullOrBlank()) {
        writableDb.delete("user_pins", "user_id = ?", arrayOf(activeUserId))
      }
      writableDb.update(
        "auth_state",
        ContentValues().apply {
          putNull("pin_salt")
          putNull("pin_hash")
          put("failed_attempts", 0)
          put("locked_until_ms", 0L)
        },
        "id = 1",
        null,
      )
      writableDb.setTransactionSuccessful()
    } finally {
      writableDb.endTransaction()
    }
  }

  fun findUserByEmail(email: String): UserProfile? {
    val normalized = email.trim().lowercase()
    readableDb
      .rawQuery("SELECT * FROM users WHERE LOWER(email) = ? LIMIT 1", arrayOf(normalized))
      .use { c ->
        if (!c.moveToFirst()) return null
        return UserProfile(
          id = c.getString(c.getColumnIndexOrThrow("id")),
          workerCode = c.getString(c.getColumnIndexOrThrow("worker_code")),
          email = c.getString(c.getColumnIndexOrThrow("email")),
          fullName = c.getString(c.getColumnIndexOrThrow("full_name")),
          role = c.getString(c.getColumnIndexOrThrow("role")),
          villageId = c.getString(c.getColumnIndexOrThrow("village_id")),
          villageName = c.getString(c.getColumnIndexOrThrow("village_name")),
          phcName = c.getString(c.getColumnIndexOrThrow("phc_name")),
          phcPhone = c.getString(c.getColumnIndexOrThrow("phc_phone")),
          isDemoUser = c.getInt(c.getColumnIndexOrThrow("is_demo_user")) == 1,
        )
      }
  }

  private fun findUserPinLocked(db: SQLiteDatabase, userId: String): StoredPinHash? {
    db.rawQuery("SELECT pin_salt, pin_hash FROM user_pins WHERE user_id = ? LIMIT 1", arrayOf(userId))
      .use { c ->
        if (!c.moveToFirst()) return null
        val salt = c.getStringOrNull("pin_salt") ?: return null
        val hash = c.getStringOrNull("pin_hash") ?: return null
        return StoredPinHash(saltBase64 = salt, hashBase64 = hash)
      }
  }

  fun updateLockoutState(state: LockoutState) {
    writableDb.update(
      "auth_state",
      ContentValues().apply {
        put("failed_attempts", state.failedAttempts)
        put("locked_until_ms", state.lockedUntilEpochMs)
      },
      "id = 1",
      null,
    )
  }

  fun touchLastActive() {
    writableDb.update(
      "auth_state",
      ContentValues().apply { put("last_active_ms", System.currentTimeMillis()) },
      "id = 1",
      null,
    )
  }

  fun setLanguage(language: AppLanguage) {
    writableDb.update(
      "auth_state",
      ContentValues().apply { put("language_code", language.code) },
      "id = 1",
      null,
    )
  }

  fun updateSyncPreferences(mode: DataSourceMode, url: String, simulateFailure: Boolean) {
    writableDb.update(
      "auth_state",
      ContentValues().apply {
        put("data_source_mode", mode.name)
        put("sync_api_url", url.trim().ifEmpty { "http://10.0.2.2:4000" })
        put("simulate_sync_failure", if (simulateFailure) 1 else 0)
      },
      "id = 1",
      null,
    )
  }

  fun setVoiceInputEnabled(enabled: Boolean) {
    writableDb.update(
      "auth_state",
      ContentValues().apply { put("voice_input_enabled", if (enabled) 1 else 0) },
      "id = 1",
      null,
    )
  }

  fun logoutSession() {
    writableDb.update(
      "auth_state",
      ContentValues().apply {
        putNull("active_user_id")
        putNull("session_token")
        putNull("pin_salt")
        putNull("pin_hash")
        put("failed_attempts", 0)
        put("locked_until_ms", 0L)
        put("last_active_ms", 0L)
      },
      "id = 1",
      null,
    )
  }

  fun getDashboardSnapshot(): DashboardSnapshot {
    val user = getAuthState().activeUser ?: getDefaultDemoUser()
    val patients = getAllPatients()
    val visits = getAllVisits()
    val advisories = getAdvisories()
    val syncSummary = getSyncSummary()
    val followUps = getFollowUps()

    val todaysFollowUpsCount =
      followUps.count { it.bucket == FollowUpBucket.OVERDUE || it.bucket == FollowUpBucket.DUE_TODAY }
    val highRiskCount = patients.count { it.riskLevel == RiskLevel.CRITICAL || it.riskLevel == RiskLevel.WARNING }
    val attentionPatients =
      patients
        .filter { it.riskLevel == RiskLevel.CRITICAL || it.riskLevel == RiskLevel.WARNING }
        .sortedBy {
          when (it.riskLevel) {
            RiskLevel.CRITICAL -> 0
            RiskLevel.WARNING -> 1
            RiskLevel.NORMAL -> 2
          }
        }
        .take(4)

    return DashboardSnapshot(
      user = user,
      todaysFollowUpsCount = todaysFollowUpsCount,
      highRiskCount = highRiskCount,
      visitsCompletedCount = visits.size,
      pendingSyncCount = syncSummary.pendingCount + syncSummary.failedCount,
      attentionPatients = attentionPatients,
      latestDoctorAdvice = advisories.firstOrNull { it.type == AdvisoryType.DOCTOR_ADVICE },
      latestSupervisorAdvisory = advisories.firstOrNull { it.type == AdvisoryType.SUPERVISOR_ADVISORY },
      unreadAlertsCount = advisories.count { !it.isRead },
    )
  }

  fun getAllHouseholds(): List<Household> {
    val list = mutableListOf<Household>()
    readableDb.rawQuery("SELECT * FROM families ORDER BY updated_at DESC", null).use { c ->
      while (c.moveToNext()) list += c.toHousehold()
    }
    return list
  }

  fun getHouseholdById(familyId: String): Household? {
    readableDb.rawQuery("SELECT * FROM families WHERE id = ?", arrayOf(familyId)).use { c ->
      return if (c.moveToFirst()) c.toHousehold() else null
    }
  }

  fun registerHousehold(
    headName: String,
    houseNumber: String,
    villageName: String,
    locality: String,
    phone: String?,
  ): Household {
    val user = getAuthState().activeUser ?: getDefaultDemoUser()
    val now = Instant.now().toString()
    val id = UUID.randomUUID().toString()
    val cleanNum = houseNumber.filter { it.isDigit() }.padStart(3, '0')
    val prefix = villageName.take(3).uppercase()
    val code = "HH-$prefix-$cleanNum-${id.take(4).uppercase()}"
    val formattedHouse =
      if (houseNumber.trim().startsWith("House", ignoreCase = true)) houseNumber.trim()
      else "House #${houseNumber.trim()}"

    val household = Household(
      id = id,
      householdCode = code,
      villageId = user.villageId,
      villageName = villageName.trim().ifEmpty { user.villageName },
      headName = headName.trim(),
      houseNumber = formattedHouse,
      locality = locality.trim().ifEmpty { "Main Tola" },
      phone = phone?.trim()?.takeIf { it.isNotEmpty() },
      createdBy = user.id,
      createdAt = now,
      updatedAt = now,
      syncStatus = SyncStatus.PENDING_SYNC,
    )

    writableDb.beginTransaction()
    try {
      writableDb.insertOrThrow(
        "families",
        null,
        ContentValues().apply {
          put("id", household.id)
          put("household_code", household.householdCode)
          put("village_id", household.villageId)
          put("village_name", household.villageName)
          put("head_name", household.headName)
          put("house_number", household.houseNumber)
          put("locality", household.locality)
          put("phone", household.phone)
          put("created_by", household.createdBy)
          put("created_at", household.createdAt)
          put("updated_at", household.updatedAt)
          put("sync_status", household.syncStatus.name)
        },
      )

      enqueueSyncRecordLocked(
        db = writableDb,
        recordType = "FAMILY",
        recordId = household.id,
        title = "${household.houseNumber} • Registration",
        subtitle = "${household.householdCode} • Queued locally",
        timestamp = now,
      )
      writableDb.setTransactionSuccessful()
    } finally {
      writableDb.endTransaction()
    }
    return household
  }

  fun addMemberToHousehold(
    familyId: String,
    fullName: String,
    ageYears: Int,
    ageMonths: Int?,
    gender: Gender,
    categories: List<PatientCategory>,
    gestationWeeks: Int?,
    photoPath: String? = null,
  ): Patient {
    val family = getHouseholdById(familyId) ?: getAllHouseholds().first()
    val user = getAuthState().activeUser ?: getDefaultDemoUser()
    val now = Instant.now().toString()
    val id = UUID.randomUUID().toString()
    val isPregnant = categories.contains(PatientCategory.PREGNANT)
    val effectiveCategories = categories.ifEmpty { listOf(PatientCategory.GENERAL) }

    val patient = Patient(
      id = id,
      familyId = family.id,
      villageId = family.villageId,
      villageName = family.villageName,
      houseNumber = family.houseNumber,
      fullName = fullName.trim(),
      ageYears = ageYears,
      ageMonths = ageMonths,
      gender = gender,
      categories = effectiveCategories,
      isPregnant = isPregnant,
      gestationWeeks = if (isPregnant) gestationWeeks else null,
      riskLevel = RiskLevel.NORMAL,
      referralStatus = ReferralStatus.NEW,
      latestReason = "Registered offline — screening pending",
      ashaName = user.fullName,
      lastVisitAt = null,
      nextFollowUpAt = LocalDate.now(ZoneOffset.UTC).toString() + "T09:00:00Z",
      followUpNote = "Initial health screening due",
      createdAt = now,
      updatedAt = now,
      syncStatus = SyncStatus.PENDING_SYNC,
      photoPath = photoPath,
    )

    writableDb.beginTransaction()
    try {
      writableDb.insertOrThrow(
        "patients",
        null,
        ContentValues().apply {
          put("id", patient.id)
          put("family_id", patient.familyId)
          put("village_id", patient.villageId)
          put("village_name", patient.villageName)
          put("house_number", patient.houseNumber)
          put("full_name", patient.fullName)
          put("age_years", patient.ageYears)
          if (patient.ageMonths != null) put("age_months", patient.ageMonths) else putNull("age_months")
          put("gender", patient.gender.code)
          put("categories_json", json.encodeToString(patient.categories.map { it.id }))
          put("is_pregnant", if (patient.isPregnant) 1 else 0)
          if (patient.gestationWeeks != null) put("gestation_weeks", patient.gestationWeeks) else putNull("gestation_weeks")
          put("risk_level", patient.riskLevel.name)
          put("referral_status", patient.referralStatus.name)
          put("latest_reason", patient.latestReason)
          put("asha_name", patient.ashaName)
          putNull("last_visit_at")
          put("next_follow_up_at", patient.nextFollowUpAt)
          put("follow_up_note", patient.followUpNote)
          put("created_at", patient.createdAt)
          put("updated_at", patient.updatedAt)
          put("sync_status", patient.syncStatus.name)
          if (patient.photoPath != null) put("photo_path", patient.photoPath) else putNull("photo_path")
        },
      )
      enqueueSyncRecordLocked(
        db = writableDb,
        recordType = "PATIENT",
        recordId = patient.id,
        title = "${patient.fullName} • Member Added",
        subtitle = "${family.houseNumber} • Waiting for network",
        timestamp = now,
      )
      writableDb.setTransactionSuccessful()
    } finally {
      writableDb.endTransaction()
    }
    return patient
  }

  /**
   * Appends a new immutable HealthVisit using a client-generated UUID and updates patient risk
   * summary + follow-up suggestion + sync queue inside one atomic SQLite transaction.
   */
  fun recordHealthVisit(
    patient: Patient,
    visitType: String,
    bpSystolic: Int?,
    bpDiastolic: Int?,
    bloodSugarRbs: Int?,
    temperatureF: Double?,
    spo2: Int?,
    hemoglobin: Double?,
    respiratoryRate: Int?,
    wateryStools24h: Int?,
    symptomIds: List<String>,
    notes: String?,
    riskOutput: RiskEvaluationOutput,
    ageAwareEvaluation: AgeAwareEvaluationResult? = null,
    activityContextJson: String? = null,
    repeatMeasurementJson: String? = null,
  ): HealthVisit {
    val auth = getAuthState()
    val user = auth.activeUser ?: getDefaultDemoUser()
    val now = Instant.now().toString()
    val visitId = UUID.randomUUID().toString()
    val formattedReasons = riskOutput.formattedReasons()

    val visit = HealthVisit(
      id = visitId,
      patientId = patient.id,
      patientName = patient.fullName,
      villageId = patient.villageId,
      recordedBy = user.id,
      deviceId = auth.deviceId,
      visitType = visitType,
      bpSystolic = bpSystolic,
      bpDiastolic = bpDiastolic,
      bloodSugarRbs = bloodSugarRbs,
      temperatureF = temperatureF,
      spo2 = spo2,
      hemoglobin = hemoglobin,
      respiratoryRate = respiratoryRate,
      wateryStools24h = wateryStools24h,
      symptoms = symptomIds.distinct(),
      notes = notes?.trim()?.takeIf { it.isNotEmpty() },
      riskLevel = riskOutput.level,
      riskScore = riskOutput.score,
      riskReasons = formattedReasons,
      ruleVersion = riskOutput.ruleVersion,
      recordedAt = now,
      syncStatus = SyncStatus.PENDING_SYNC,
      lastSyncError = null,
      retryCount = 0,
    )

    val followUpDays =
      when (riskOutput.level) {
        RiskLevel.CRITICAL -> 0L
        RiskLevel.WARNING -> 1L
        RiskLevel.NORMAL -> 7L
      }
    val nextFollowUp = "${LocalDate.now(ZoneOffset.UTC).plusDays(followUpDays)}T09:00:00Z"
    val nextFollowUpNote =
      when (riskOutput.level) {
        RiskLevel.CRITICAL -> "Urgent PHC referral & vitals check"
        RiskLevel.WARNING -> "Follow-up screening: ${riskOutput.primaryMeasurementSummary}"
        RiskLevel.NORMAL -> "Routine checkup"
      }

    writableDb.beginTransaction()
    try {
      writableDb.insertOrThrow(
        "visits",
        null,
        ContentValues().apply {
          put("id", visit.id)
          put("patient_id", visit.patientId)
          put("patient_name", visit.patientName)
          put("village_id", visit.villageId)
          put("recorded_by", visit.recordedBy)
          put("device_id", visit.deviceId)
          put("visit_type", visit.visitType)
          if (bpSystolic != null) put("bp_systolic", bpSystolic) else putNull("bp_systolic")
          if (bpDiastolic != null) put("bp_diastolic", bpDiastolic) else putNull("bp_diastolic")
          if (bloodSugarRbs != null) put("blood_sugar_rbs", bloodSugarRbs) else putNull("blood_sugar_rbs")
          if (temperatureF != null) put("temperature_f", temperatureF) else putNull("temperature_f")
          if (spo2 != null) put("spo2", spo2) else putNull("spo2")
          if (hemoglobin != null) put("hemoglobin", hemoglobin) else putNull("hemoglobin")
          if (respiratoryRate != null) put("respiratory_rate", respiratoryRate) else putNull("respiratory_rate")
          if (wateryStools24h != null) put("watery_stools_24h", wateryStools24h) else putNull("watery_stools_24h")
          put("symptoms_json", json.encodeToString(visit.symptoms))
          put("notes", visit.notes)
          put("risk_level", visit.riskLevel.name)
          put("risk_score", visit.riskScore)
          put("risk_reasons_json", json.encodeToString(formattedReasons))
          put("rule_version", visit.ruleVersion)
          ageAwareEvaluation?.let { eval ->
            put("rule_checksum", eval.ruleChecksumSha256)
            put("screening_risk_level", eval.riskLevel.name)
            put("age_group", eval.ageProfile.ageGroup.name)
            put("stale_rule_warning", if (eval.staleRuleWarning?.isStale == true) 1 else 0)
            put("explanation_json", json.encodeToString(eval))
          }
          if (activityContextJson != null) put("activity_context_json", activityContextJson)
          if (repeatMeasurementJson != null) put("repeat_measurement_json", repeatMeasurementJson)
          put("recorded_at", visit.recordedAt)
          put("sync_status", SyncStatus.PENDING_SYNC.name)
          putNull("last_sync_error")
          put("retry_count", 0)
        },
      )

      val newReferralStatus =
        if (riskOutput.level == RiskLevel.CRITICAL && patient.referralStatus == ReferralStatus.TREATED) {
          ReferralStatus.NEW.name
        } else {
          patient.referralStatus.name
        }

      writableDb.update(
        "patients",
        ContentValues().apply {
          put("risk_level", riskOutput.level.name)
          put("referral_status", newReferralStatus)
          put("latest_reason", riskOutput.primaryMeasurementSummary)
          put("last_visit_at", now)
          put("next_follow_up_at", nextFollowUp)
          put("follow_up_note", nextFollowUpNote)
          put("updated_at", now)
        },
        "id = ?",
        arrayOf(patient.id),
      )

      ageAwareEvaluation?.let { eval ->
        writableDb.insertOrThrow(
          "evaluation_audit_log",
          null,
          ContentValues().apply {
            put("id", UUID.randomUUID().toString())
            put("visit_id", visit.id)
            put("patient_id", patient.id)
            put("age_group", eval.ageProfile.ageGroup.name)
            put("screening_risk_level", eval.riskLevel.name)
            put("rule_version", eval.ruleVersion)
            put("rule_checksum", eval.ruleChecksumSha256)
            put("stale_rule_warning", if (eval.staleRuleWarning?.isStale == true) 1 else 0)
            put("explanation_json", json.encodeToString(eval))
            put("evaluated_at", eval.evaluatedAtUtc)
          },
        )
      }

      enqueueSyncRecordLocked(
        db = writableDb,
        recordType = "VISIT",
        recordId = visit.id,
        title = "${patient.fullName} • Visit",
        subtitle = "${riskOutput.primaryMeasurementSummary} • Queued locally",
        timestamp = now,
      )
      writableDb.setTransactionSuccessful()
    } finally {
      writableDb.endTransaction()
    }
    return visit
  }

  fun saveRuleBundle(bundle: AgeScreeningRuleSetBundle, rawJson: String, setActive: Boolean = false) {
    val now = Instant.now().toString()
    writableDb.beginTransaction()
    try {
      if (setActive) {
        writableDb.execSQL("UPDATE rule_bundles SET is_active = 0")
      }
      writableDb.insertWithOnConflict(
        "rule_bundles",
        null,
        ContentValues().apply {
          put("version", bundle.ruleVersion)
          put("checksum_sha256", bundle.checksumSha256)
          put("status", bundle.status)
          put("threshold_review_status", bundle.thresholdReviewStatus)
          put("rules_json", rawJson)
          put("synced_at", now)
          put("is_active", if (setActive) 1 else 0)
        },
        SQLiteDatabase.CONFLICT_REPLACE,
      )
      writableDb.setTransactionSuccessful()
    } finally {
      writableDb.endTransaction()
    }
  }

  fun markPatientReferred(patientId: String) {
    val now = Instant.now().toString()
    writableDb.update(
      "patients",
      ContentValues().apply {
        put("referral_status", ReferralStatus.REFERRED.name)
        put("updated_at", now)
      },
      "id = ?",
      arrayOf(patientId),
    )
  }

  fun updatePatientPhoto(patientId: String, photoPath: String?) {
    writableDb.update(
      "patients",
      ContentValues().apply {
        if (photoPath != null) put("photo_path", photoPath) else putNull("photo_path")
        put("updated_at", Instant.now().toString())
      },
      "id = ?",
      arrayOf(patientId),
    )
  }

  fun markFollowUpCheckedToday(patientId: String) {
    val nextWeek = "${LocalDate.now(ZoneOffset.UTC).plusDays(7)}T09:00:00Z"
    writableDb.update(
      "patients",
      ContentValues().apply {
        put("next_follow_up_at", nextWeek)
        put("updated_at", Instant.now().toString())
      },
      "id = ?",
      arrayOf(patientId),
    )
  }

  fun getAllPatients(query: String = "", filterKey: String = "ALL"): List<Patient> {
    val list = mutableListOf<Patient>()
    readableDb
      .rawQuery(
        "SELECT * FROM patients ORDER BY CASE risk_level WHEN 'CRITICAL' THEN 0 WHEN 'WARNING' THEN 1 ELSE 2 END, updated_at DESC",
        null,
      )
      .use { c ->
        while (c.moveToNext()) list += c.toPatient()
      }

    val cleanQuery = query.trim().lowercase()
    return list.filter { p ->
      val matchesSearch =
        cleanQuery.isEmpty() ||
          p.fullName.lowercase().contains(cleanQuery) ||
          p.houseNumber.lowercase().contains(cleanQuery) ||
          p.villageName.lowercase().contains(cleanQuery) ||
          (p.latestReason?.lowercase()?.contains(cleanQuery) == true)

      val matchesFilter =
        when (filterKey.uppercase()) {
          "PREGNANT" -> p.isPregnant
          "HIGH_RISK" -> p.riskLevel == RiskLevel.CRITICAL || p.riskLevel == RiskLevel.WARNING
          "RAMPUR" -> p.villageName.equals("Rampur", ignoreCase = true)
          else -> true
        }
      matchesSearch && matchesFilter
    }
  }

  fun getPatientById(patientId: String): Patient? {
    readableDb.rawQuery("SELECT * FROM patients WHERE id = ?", arrayOf(patientId)).use { c ->
      return if (c.moveToFirst()) c.toPatient() else null
    }
  }

  fun getPatientsInFamily(familyId: String): List<Patient> {
    val list = mutableListOf<Patient>()
    readableDb
      .rawQuery("SELECT * FROM patients WHERE family_id = ? ORDER BY age_years DESC", arrayOf(familyId))
      .use { c ->
        while (c.moveToNext()) list += c.toPatient()
      }
    return list
  }

  fun getPatientDetail(patientId: String): PatientDetailSnapshot? {
    val patient = getPatientById(patientId) ?: return null
    val family = getHouseholdById(patient.familyId)
    val visits = getVisitsForPatient(patientId)
    val doctorAdvice =
      getAdvisories().firstOrNull { it.patientId == patientId && it.type == AdvisoryType.DOCTOR_ADVICE }
    return PatientDetailSnapshot(
      patient = patient,
      household = family,
      visits = visits,
      doctorAdvice = doctorAdvice,
    )
  }

  fun getVisitsForPatient(patientId: String): List<HealthVisit> {
    val list = mutableListOf<HealthVisit>()
    readableDb
      .rawQuery("SELECT * FROM visits WHERE patient_id = ? ORDER BY recorded_at DESC", arrayOf(patientId))
      .use { c ->
        while (c.moveToNext()) list += c.toVisit()
      }
    return list
  }

  fun getAllVisits(): List<HealthVisit> {
    val list = mutableListOf<HealthVisit>()
    readableDb.rawQuery("SELECT * FROM visits ORDER BY recorded_at DESC", null).use { c ->
      while (c.moveToNext()) list += c.toVisit()
    }
    return list
  }

  fun getVisitById(visitId: String): HealthVisit? {
    readableDb.rawQuery("SELECT * FROM visits WHERE id = ?", arrayOf(visitId)).use { c ->
      return if (c.moveToFirst()) c.toVisit() else null
    }
  }

  fun getAdvisories(): List<AdvisoryItem> {
    val list = mutableListOf<AdvisoryItem>()
    readableDb
      .rawQuery("SELECT * FROM advisories ORDER BY is_high_priority DESC, created_at DESC", null)
      .use { c ->
        while (c.moveToNext()) {
          list += AdvisoryItem(
            id = c.getString(c.getColumnIndexOrThrow("id")),
            type =
              if (c.getString(c.getColumnIndexOrThrow("advisory_type")) == "SUPERVISOR_ADVISORY")
                AdvisoryType.SUPERVISOR_ADVISORY
              else AdvisoryType.DOCTOR_ADVICE,
            title = c.getString(c.getColumnIndexOrThrow("title")),
            titleHi = c.getString(c.getColumnIndexOrThrow("title_hi")),
            message = c.getString(c.getColumnIndexOrThrow("message")),
            messageHi = c.getString(c.getColumnIndexOrThrow("message_hi")),
            authorName = c.getString(c.getColumnIndexOrThrow("author_name")),
            authorRole = c.getString(c.getColumnIndexOrThrow("author_role")),
            patientId = c.getStringOrNull("patient_id"),
            villageName = c.getString(c.getColumnIndexOrThrow("village_name")),
            isHighPriority = c.getInt(c.getColumnIndexOrThrow("is_high_priority")) == 1,
            createdAt = c.getString(c.getColumnIndexOrThrow("created_at")),
            expiresAt = c.getStringOrNull("expires_at"),
            isRead = c.getInt(c.getColumnIndexOrThrow("is_read")) == 1,
          )
        }
      }
    return list
  }

  fun markAdvisoryRead(advisoryId: String) {
    writableDb.update(
      "advisories",
      ContentValues().apply { put("is_read", 1) },
      "id = ?",
      arrayOf(advisoryId),
    )
  }

  fun getFollowUps(): List<FollowUpItem> {
    val today = LocalDate.now(ZoneOffset.UTC)
    return getAllPatients()
      .filter { it.nextFollowUpAt != null }
      .map { patient ->
        val dueDate = parseDate(patient.nextFollowUpAt) ?: today
        val bucket =
          when {
            dueDate.isBefore(today) -> FollowUpBucket.OVERDUE
            dueDate.isEqual(today) -> FollowUpBucket.DUE_TODAY
            else -> FollowUpBucket.UPCOMING
          }
        val dueLabel =
          when (bucket) {
            FollowUpBucket.OVERDUE -> dueDate.format(DateTimeFormatter.ofPattern("dd MMM"))
            FollowUpBucket.DUE_TODAY -> "Today"
            FollowUpBucket.UPCOMING -> dueDate.format(DateTimeFormatter.ofPattern("dd MMM"))
          }
        FollowUpItem(
          patient = patient,
          dueLabel = dueLabel,
          reason = patient.followUpNote ?: patient.latestReason ?: "Routine screening check",
          bucket = bucket,
        )
      }
      .sortedBy {
        when (it.bucket) {
          FollowUpBucket.OVERDUE -> 0
          FollowUpBucket.DUE_TODAY -> 1
          FollowUpBucket.UPCOMING -> 2
        }
      }
  }

  fun getPerformanceMetrics(): PerformanceMetrics {
    val visits = getAllVisits()
    val households = getAllHouseholds()
    val today = LocalDate.now(ZoneOffset.UTC)
    val recent7Days =
      (6 downTo 0).map { offset ->
        val day = today.minusDays(offset.toLong())
        val prefix = day.format(DateTimeFormatter.ISO_LOCAL_DATE)
        val count = visits.count { it.recordedAt.startsWith(prefix) }
        val dayShort = day.dayOfWeek.name.take(1)
        DailyVisitCount(dayShortLabel = dayShort, count = count)
      }
    val screenedHouseholds = households.size
    val targetHouseholds = maxOf(screenedHouseholds + 4, 10)
    val coverage = ((screenedHouseholds.toDouble() / targetHouseholds) * 100).toInt().coerceIn(0, 100)
    val followUps = getFollowUps()
    val completedFollowUps = followUps.count { it.bucket == FollowUpBucket.UPCOMING }
    return PerformanceMetrics(
      visitsThisWeek = visits.size,
      householdsScreened = screenedHouseholds,
      totalHouseholdsTarget = targetHouseholds,
      coveragePercent = coverage,
      followUpsCompleted = completedFollowUps,
      followUpsTotal = followUps.size.coerceAtLeast(1),
      dailyCounts = recent7Days,
    )
  }

  fun getSyncSummary(): SyncSummary {
    val auth = getAuthState()
    val items = getSyncQueueItems()
    return SyncSummary(
      pendingCount = items.count { it.status == SyncStatus.PENDING_SYNC || it.status == SyncStatus.LOCAL_ONLY },
      syncedCount = items.count { it.status == SyncStatus.SYNCED },
      failedCount = items.count { it.status == SyncStatus.SYNC_FAILED },
      lastSyncedAtLabel = formatTimeShort(auth.lastSyncedAt) ?: "Today, 07:15 AM",
      activities = items,
    )
  }

  fun getSyncQueueItems(): List<SyncActivityItem> {
    val list = mutableListOf<SyncActivityItem>()
    readableDb
      .rawQuery(
        "SELECT * FROM sync_queue ORDER BY CASE status WHEN 'SYNC_FAILED' THEN 0 WHEN 'PENDING_SYNC' THEN 1 WHEN 'LOCAL_ONLY' THEN 2 ELSE 3 END, updated_at DESC",
        null,
      )
      .use { c ->
        while (c.moveToNext()) {
          val updated = c.getString(c.getColumnIndexOrThrow("updated_at"))
          list += SyncActivityItem(
            id = c.getString(c.getColumnIndexOrThrow("id")),
            recordType = c.getString(c.getColumnIndexOrThrow("record_type")),
            recordId = c.getString(c.getColumnIndexOrThrow("record_id")),
            title = c.getString(c.getColumnIndexOrThrow("title")),
            subtitle = c.getString(c.getColumnIndexOrThrow("subtitle")),
            status = SyncStatus.fromAny(c.getString(c.getColumnIndexOrThrow("status"))),
            attemptCount = c.getInt(c.getColumnIndexOrThrow("attempt_count")),
            errorMessage = c.getStringOrNull("last_error"),
            timestampLabel = formatTimeShort(updated) ?: "Saved locally",
            updatedAt = updated,
          )
        }
      }
    return list
  }

  fun getPendingBatches(limit: Int = 50): List<SyncActivityItem> {
    val list = mutableListOf<SyncActivityItem>()
    readableDb
      .rawQuery(
        "SELECT * FROM sync_queue WHERE status IN ('PENDING_SYNC', 'LOCAL_ONLY', 'SYNC_FAILED') ORDER BY created_at ASC LIMIT ?",
        arrayOf(limit.toString()),
      )
      .use { c ->
        while (c.moveToNext()) {
          val updated = c.getString(c.getColumnIndexOrThrow("updated_at"))
          list += SyncActivityItem(
            id = c.getString(c.getColumnIndexOrThrow("id")),
            recordType = c.getString(c.getColumnIndexOrThrow("record_type")),
            recordId = c.getString(c.getColumnIndexOrThrow("record_id")),
            title = c.getString(c.getColumnIndexOrThrow("title")),
            subtitle = c.getString(c.getColumnIndexOrThrow("subtitle")),
            status = SyncStatus.fromAny(c.getString(c.getColumnIndexOrThrow("status"))),
            attemptCount = c.getInt(c.getColumnIndexOrThrow("attempt_count")),
            errorMessage = c.getStringOrNull("last_error"),
            timestampLabel = formatTimeShort(updated) ?: "Queued",
            updatedAt = updated,
          )
        }
      }
    return list
  }

  fun getPendingFamiliesByIds(ids: Set<String>): List<Household> =
    getAllHouseholds().filter { it.id in ids }

  fun getPendingPatientsByIds(ids: Set<String>): List<Patient> =
    getAllPatients().filter { it.id in ids }

  fun getPendingVisitsByIds(ids: Set<String>): List<HealthVisit> =
    getAllVisits().filter { it.id in ids }

  fun markQueueIdsSynced(acceptedRecordIds: Set<String>, serverTime: String) {
    if (acceptedRecordIds.isEmpty()) return
    writableDb.beginTransaction()
    try {
      for (recordId in acceptedRecordIds) {
        writableDb.update(
          "sync_queue",
          ContentValues().apply {
            put("status", SyncStatus.SYNCED.name)
            put("subtitle", "Server confirmed")
            putNull("last_error")
            put("updated_at", serverTime)
          },
          "record_id = ?",
          arrayOf(recordId),
        )
        writableDb.update(
          "families",
          ContentValues().apply { put("sync_status", SyncStatus.SYNCED.name) },
          "id = ?",
          arrayOf(recordId),
        )
        writableDb.update(
          "patients",
          ContentValues().apply { put("sync_status", SyncStatus.SYNCED.name) },
          "id = ?",
          arrayOf(recordId),
        )
        writableDb.update(
          "visits",
          ContentValues().apply {
            put("sync_status", SyncStatus.SYNCED.name)
            putNull("last_sync_error")
          },
          "id = ?",
          arrayOf(recordId),
        )
      }
      writableDb.update(
        "auth_state",
        ContentValues().apply { put("last_synced_at", serverTime) },
        "id = 1",
        null,
      )
      writableDb.setTransactionSuccessful()
    } finally {
      writableDb.endTransaction()
    }
  }

  fun markQueueItemFailed(recordId: String, reason: String) {
    val now = Instant.now().toString()
    writableDb.beginTransaction()
    try {
      writableDb.execSQL(
        "UPDATE sync_queue SET status = ?, attempt_count = attempt_count + 1, last_error = ?, subtitle = ?, updated_at = ? WHERE record_id = ?",
        arrayOf(SyncStatus.SYNC_FAILED.name, reason, "Upload interrupted", now, recordId),
      )
      writableDb.execSQL(
        "UPDATE families SET sync_status = ? WHERE id = ?",
        arrayOf(SyncStatus.SYNC_FAILED.name, recordId),
      )
      writableDb.execSQL(
        "UPDATE patients SET sync_status = ? WHERE id = ?",
        arrayOf(SyncStatus.SYNC_FAILED.name, recordId),
      )
      writableDb.execSQL(
        "UPDATE visits SET sync_status = ?, retry_count = retry_count + 1, last_sync_error = ? WHERE id = ?",
        arrayOf(SyncStatus.SYNC_FAILED.name, reason, recordId),
      )
      writableDb.setTransactionSuccessful()
    } finally {
      writableDb.endTransaction()
    }
  }

  fun resetFailedItemToPending(recordId: String) {
    val now = Instant.now().toString()
    writableDb.beginTransaction()
    try {
      writableDb.update(
        "sync_queue",
        ContentValues().apply {
          put("status", SyncStatus.PENDING_SYNC.name)
          put("subtitle", "Kept in pending queue")
          putNull("last_error")
          put("updated_at", now)
        },
        "record_id = ?",
        arrayOf(recordId),
      )
      writableDb.update(
        "families",
        ContentValues().apply { put("sync_status", SyncStatus.PENDING_SYNC.name) },
        "id = ?",
        arrayOf(recordId),
      )
      writableDb.update(
        "patients",
        ContentValues().apply { put("sync_status", SyncStatus.PENDING_SYNC.name) },
        "id = ?",
        arrayOf(recordId),
      )
      writableDb.update(
        "visits",
        ContentValues().apply { put("sync_status", SyncStatus.PENDING_SYNC.name) },
        "id = ?",
        arrayOf(recordId),
      )
      writableDb.setTransactionSuccessful()
    } finally {
      writableDb.endTransaction()
    }
  }

  fun getLocalStorageUsageLabel(): String {
    val dbFile: File = context.getDatabasePath(SwasthSetuDbHelper.DB_NAME)
    if (!dbFile.exists()) return "< 1 MB"
    val kb = (dbFile.length() / 1024.0)
    return if (kb < 1024) "${kb.toInt().coerceAtLeast(1)} KB" else "${String.format("%.1f", kb / 1024.0)} MB"
  }

  private fun findUserById(userId: String): UserProfile? {
    readableDb.rawQuery("SELECT * FROM users WHERE id = ?", arrayOf(userId)).use { c ->
      if (!c.moveToFirst()) return null
      return UserProfile(
        id = c.getString(c.getColumnIndexOrThrow("id")),
        workerCode = c.getString(c.getColumnIndexOrThrow("worker_code")),
        email = c.getString(c.getColumnIndexOrThrow("email")),
        fullName = c.getString(c.getColumnIndexOrThrow("full_name")),
        role = c.getString(c.getColumnIndexOrThrow("role")),
        villageId = c.getString(c.getColumnIndexOrThrow("village_id")),
        villageName = c.getString(c.getColumnIndexOrThrow("village_name")),
        phcName = c.getString(c.getColumnIndexOrThrow("phc_name")),
        phcPhone = c.getString(c.getColumnIndexOrThrow("phc_phone")),
        isDemoUser = c.getInt(c.getColumnIndexOrThrow("is_demo_user")) == 1,
      )
    }
  }

  private fun enqueueSyncRecordLocked(
    db: SQLiteDatabase,
    recordType: String,
    recordId: String,
    title: String,
    subtitle: String,
    timestamp: String,
  ) {
    db.insertOrThrow(
      "sync_queue",
      null,
      ContentValues().apply {
        put("id", UUID.randomUUID().toString())
        put("record_type", recordType)
        put("record_id", recordId)
        put("title", title)
        put("subtitle", subtitle)
        put("status", SyncStatus.PENDING_SYNC.name)
        put("attempt_count", 0)
        putNull("last_error")
        put("next_retry_at_ms", 0L)
        put("created_at", timestamp)
        put("updated_at", timestamp)
      },
    )
  }

  private fun Cursor.getStringOrNull(col: String): String? {
    val idx = getColumnIndex(col)
    if (idx < 0 || isNull(idx)) return null
    return getString(idx)
  }

  private fun Cursor.getIntOrNull(col: String): Int? {
    val idx = getColumnIndex(col)
    if (idx < 0 || isNull(idx)) return null
    return getInt(idx)
  }

  private fun Cursor.getDoubleOrNull(col: String): Double? {
    val idx = getColumnIndex(col)
    if (idx < 0 || isNull(idx)) return null
    return getDouble(idx)
  }

  private fun Cursor.toHousehold(): Household =
    Household(
      id = getString(getColumnIndexOrThrow("id")),
      householdCode = getString(getColumnIndexOrThrow("household_code")),
      villageId = getString(getColumnIndexOrThrow("village_id")),
      villageName = getString(getColumnIndexOrThrow("village_name")),
      headName = getString(getColumnIndexOrThrow("head_name")),
      houseNumber = getString(getColumnIndexOrThrow("house_number")),
      locality = getString(getColumnIndexOrThrow("locality")),
      phone = getStringOrNull("phone"),
      createdBy = getString(getColumnIndexOrThrow("created_by")),
      createdAt = getString(getColumnIndexOrThrow("created_at")),
      updatedAt = getString(getColumnIndexOrThrow("updated_at")),
      syncStatus = SyncStatus.fromAny(getStringOrNull("sync_status")),
      photoPath = getStringOrNull("photo_path"),
    )

  private fun Cursor.toPatient(): Patient {
    val rawCats = getStringOrNull("categories_json") ?: "[]"
    val catIds = runCatching { json.decodeFromString<List<String>>(rawCats) }.getOrDefault(emptyList())
    return Patient(
      id = getString(getColumnIndexOrThrow("id")),
      familyId = getString(getColumnIndexOrThrow("family_id")),
      villageId = getString(getColumnIndexOrThrow("village_id")),
      villageName = getString(getColumnIndexOrThrow("village_name")),
      houseNumber = getString(getColumnIndexOrThrow("house_number")),
      fullName = getString(getColumnIndexOrThrow("full_name")),
      ageYears = getInt(getColumnIndexOrThrow("age_years")),
      ageMonths = getIntOrNull("age_months"),
      gender = Gender.fromCode(getStringOrNull("gender")),
      categories = catIds.mapNotNull { PatientCategory.fromId(it) }.ifEmpty { listOf(PatientCategory.GENERAL) },
      isPregnant = getInt(getColumnIndexOrThrow("is_pregnant")) == 1,
      gestationWeeks = getIntOrNull("gestation_weeks"),
      riskLevel = RiskLevel.fromAny(getStringOrNull("risk_level")),
      referralStatus = ReferralStatus.fromAny(getStringOrNull("referral_status")),
      latestReason = getStringOrNull("latest_reason"),
      ashaName = getString(getColumnIndexOrThrow("asha_name")),
      lastVisitAt = getStringOrNull("last_visit_at"),
      nextFollowUpAt = getStringOrNull("next_follow_up_at"),
      followUpNote = getStringOrNull("follow_up_note"),
      createdAt = getString(getColumnIndexOrThrow("created_at")),
      updatedAt = getString(getColumnIndexOrThrow("updated_at")),
      syncStatus = SyncStatus.fromAny(getStringOrNull("sync_status")),
      photoPath = getStringOrNull("photo_path"),
    )
  }

  private fun Cursor.toVisit(): HealthVisit {
    val symptoms =
      runCatching { json.decodeFromString<List<String>>(getString(getColumnIndexOrThrow("symptoms_json"))) }
        .getOrDefault(emptyList())
    val reasons =
      runCatching { json.decodeFromString<List<String>>(getString(getColumnIndexOrThrow("risk_reasons_json"))) }
        .getOrDefault(emptyList())
    return HealthVisit(
      id = getString(getColumnIndexOrThrow("id")),
      patientId = getString(getColumnIndexOrThrow("patient_id")),
      patientName = getString(getColumnIndexOrThrow("patient_name")),
      villageId = getString(getColumnIndexOrThrow("village_id")),
      recordedBy = getString(getColumnIndexOrThrow("recorded_by")),
      deviceId = getString(getColumnIndexOrThrow("device_id")),
      visitType = getString(getColumnIndexOrThrow("visit_type")),
      bpSystolic = getIntOrNull("bp_systolic"),
      bpDiastolic = getIntOrNull("bp_diastolic"),
      bloodSugarRbs = getIntOrNull("blood_sugar_rbs"),
      temperatureF = getDoubleOrNull("temperature_f"),
      spo2 = getIntOrNull("spo2"),
      hemoglobin = getDoubleOrNull("hemoglobin"),
      respiratoryRate = getIntOrNull("respiratory_rate"),
      wateryStools24h = getIntOrNull("watery_stools_24h"),
      symptoms = symptoms,
      notes = getStringOrNull("notes"),
      riskLevel = RiskLevel.fromAny(getStringOrNull("risk_level")),
      riskScore = getDouble(getColumnIndexOrThrow("risk_score")),
      riskReasons = reasons,
      ruleVersion = getString(getColumnIndexOrThrow("rule_version")),
      recordedAt = getString(getColumnIndexOrThrow("recorded_at")),
      syncStatus = SyncStatus.fromAny(getStringOrNull("sync_status")),
      lastSyncError = getStringOrNull("last_sync_error"),
      retryCount = getInt(getColumnIndexOrThrow("retry_count")),
    )
  }

  private fun parseDate(iso: String?): LocalDate? =
    iso?.take(10)?.let { raw -> runCatching { LocalDate.parse(raw) }.getOrNull() }

  private fun formatTimeShort(iso: String?): String? {
    if (iso.isNullOrBlank()) return null
    return runCatching {
      val instant = Instant.parse(iso)
      val z = instant.atZone(ZoneOffset.UTC)
      z.format(DateTimeFormatter.ofPattern("hh:mm a"))
    }.getOrNull()
  }
}
