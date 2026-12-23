package com.swasthsetu.asha.data.local

import android.content.ContentValues
import android.database.sqlite.SQLiteDatabase
import java.time.LocalDate
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import java.util.UUID

/**
 * Populates synthetic fictional demo village records so ASHA workers/evaluators can test every
 * offline flow (household registration, dynamic risk screening, referral, retry queue, reminders)
 * without real patient data or PII.
 */
object SeedDataFactory {

  val DEMO_USER_ID = "00000000-0000-4000-8000-000000000301"
  val FAMILY_RAMPRASAD_ID = "10000000-0000-4000-8000-000000000014"
  val FAMILY_YADAV_ID = "10000000-0000-4000-8000-000000000019"
  val FAMILY_SHARMA_ID = "10000000-0000-4000-8000-000000000022"

  val PATIENT_SUNITA_ID = "20000000-0000-4000-8000-000000000001"
  val PATIENT_AARAV_ID = "20000000-0000-4000-8000-000000000002"
  val PATIENT_KAVITA_ID = "20000000-0000-4000-8000-000000000003"
  val PATIENT_RAM_PRASAD_ID = "20000000-0000-4000-8000-000000000004"

  fun seedIfEmpty(db: SQLiteDatabase) {
    db.rawQuery("SELECT COUNT(*) FROM users", null).use { cursor ->
      if (cursor.moveToFirst() && cursor.getInt(0) > 0) return
    }

    val today = LocalDate.now(ZoneOffset.UTC)
    fun isoDaysAgo(days: Long, time: String = "09:30:00"): String =
      "${today.minusDays(days).format(DateTimeFormatter.ISO_LOCAL_DATE)}T${time}Z"
    fun isoDaysAhead(days: Long): String =
      "${today.plusDays(days).format(DateTimeFormatter.ISO_LOCAL_DATE)}T09:00:00Z"

    db.insertOrThrow(
      "users",
      null,
      ContentValues().apply {
        put("id", DEMO_USER_ID)
        put("worker_code", "ASHA-DEMO-01")
        put("email", "asha.kavita@swasthsetu.demo")
        put("full_name", "Kavita Demo Worker")
        put("role", "ASHA")
        put("village_id", "00000000-0000-4000-9000-000000000020")
        put("village_name", "Devpur Demo Village")
        put("phc_name", "PHC Devpur Demo")
        put("phc_phone", "+91 522 284 1902")
        put("is_demo_user", 1)
      },
    )

    db.insertOrThrow(
      "auth_state",
      null,
      ContentValues().apply {
        put("id", 1)
        putNull("active_user_id")
        put("device_id", "22222222-2222-4222-8222-222222222600")
        putNull("session_token")
        putNull("pin_salt")
        putNull("pin_hash")
        put("failed_attempts", 0)
        put("locked_until_ms", 0L)
        put("last_active_ms", 0L)
        put("language_code", "en")
        put("data_source_mode", "API")
        put("sync_api_url", "http://10.0.2.2:4000")
        put("simulate_sync_failure", 0)
        put("voice_input_enabled", 1)
        put("last_synced_at", isoDaysAgo(0, "07:15:00"))
      },
    )

    // Families
    insertFamily(
      db,
      id = FAMILY_RAMPRASAD_ID,
      code = "HH-RMP-014",
      villageId = "00000000-0000-4000-9000-000000000020",
      villageName = "Devpur Demo Village",
      headName = "Ramesh Yadav",
      houseNumber = "House #14",
      locality = "East Tola",
      phone = "9876501401",
      createdAt = isoDaysAgo(5, "08:00:00"),
      updatedAt = isoDaysAgo(0, "09:15:00"),
      syncStatus = "SYNC_FAILED",
    )
    insertFamily(
      db,
      id = FAMILY_YADAV_ID,
      code = "HH-RMP-019",
      villageId = "00000000-0000-4000-9000-000000000020",
      villageName = "Devpur Demo Village",
      headName = "Suresh Kumar",
      houseNumber = "House #19",
      locality = "Temple Ward",
      phone = "9876501902",
      createdAt = isoDaysAgo(6, "10:00:00"),
      updatedAt = isoDaysAgo(1, "11:30:00"),
      syncStatus = "SYNCED",
    )
    insertFamily(
      db,
      id = FAMILY_SHARMA_ID,
      code = "HH-RMP-022",
      villageId = "00000000-0000-4000-9000-000000000020",
      villageName = "Devpur Demo Village",
      headName = "Mahesh Sharma",
      houseNumber = "House #22",
      locality = "North Tola",
      phone = "9876502203",
      createdAt = isoDaysAgo(4, "09:00:00"),
      updatedAt = isoDaysAgo(2, "10:15:00"),
      syncStatus = "SYNCED",
    )

    // Patients
    insertPatient(
      db,
      id = PATIENT_SUNITA_ID,
      familyId = FAMILY_RAMPRASAD_ID,
      villageId = "00000000-0000-4000-9000-000000000020",
      villageName = "Devpur Demo Village",
      houseNumber = "House #14",
      fullName = "Sunita Devi",
      ageYears = 28,
      ageMonths = null,
      gender = "F",
      categoriesJson = """["pregnant","high_bp"]""",
      isPregnant = 1,
      gestationWeeks = 28,
      riskLevel = "CRITICAL",
      referralStatus = "NEW",
      latestReason = "High BP (170/112) & headache / swelling",
      lastVisitAt = isoDaysAgo(0, "09:42:00"),
      nextFollowUpAt = isoDaysAgo(0, "10:00:00"),
      followUpNote = "Urgent BP & PHC referral check",
      createdAt = isoDaysAgo(14, "09:00:00"),
      updatedAt = isoDaysAgo(0, "09:42:00"),
      syncStatus = "PENDING_SYNC",
    )
    insertPatient(
      db,
      id = PATIENT_AARAV_ID,
      familyId = FAMILY_YADAV_ID,
      villageId = "00000000-0000-4000-9000-000000000020",
      villageName = "Devpur Demo Village",
      houseNumber = "House #19",
      fullName = "Aarav Kumar",
      ageYears = 3,
      ageMonths = 36,
      gender = "M",
      categoriesJson = """["child_under_5"]""",
      isPregnant = 0,
      gestationWeeks = null,
      riskLevel = "WARNING",
      referralStatus = "NEW",
      latestReason = "Moderate Fever (101.6 °F) & cough for 2 days",
      lastVisitAt = isoDaysAgo(2, "11:20:00"),
      nextFollowUpAt = isoDaysAgo(0, "09:30:00"),
      followUpNote = "Re-check temperature & respiratory rate",
      createdAt = isoDaysAgo(20, "10:00:00"),
      updatedAt = isoDaysAgo(2, "11:20:00"),
      syncStatus = "SYNCED",
    )
    insertPatient(
      db,
      id = PATIENT_KAVITA_ID,
      familyId = FAMILY_SHARMA_ID,
      villageId = "00000000-0000-4000-9000-000000000020",
      villageName = "Devpur Demo Village",
      houseNumber = "House #22",
      fullName = "Kavita Sharma",
      ageYears = 34,
      ageMonths = null,
      gender = "F",
      categoriesJson = """["diabetes"]""",
      isPregnant = 0,
      gestationWeeks = null,
      riskLevel = "WARNING",
      referralStatus = "REVIEWED",
      latestReason = "Blood sugar 218 mg/dL (Rule ≥ 200)",
      lastVisitAt = isoDaysAgo(6, "08:50:00"),
      nextFollowUpAt = isoDaysAgo(1, "09:00:00"),
      followUpNote = "Blood sugar re-check (218 mg/dL)",
      createdAt = isoDaysAgo(30, "08:00:00"),
      updatedAt = isoDaysAgo(6, "08:50:00"),
      syncStatus = "SYNCED",
    )
    insertPatient(
      db,
      id = PATIENT_RAM_PRASAD_ID,
      familyId = FAMILY_RAMPRASAD_ID,
      villageId = "00000000-0000-4000-9000-000000000020",
      villageName = "Devpur Demo Village",
      houseNumber = "House #14",
      fullName = "Ram Prasad",
      ageYears = 64,
      ageMonths = null,
      gender = "M",
      categoriesJson = """["elderly"]""",
      isPregnant = 0,
      gestationWeeks = null,
      riskLevel = "NORMAL",
      referralStatus = "TREATED",
      latestReason = "Vitals within normal thresholds",
      lastVisitAt = isoDaysAgo(0, "07:15:00"),
      nextFollowUpAt = isoDaysAhead(4),
      followUpNote = "Routine BP check",
      createdAt = isoDaysAgo(25, "07:00:00"),
      updatedAt = isoDaysAgo(0, "07:15:00"),
      syncStatus = "SYNCED",
    )

    // Historical & current append-only visits
    insertVisit(
      db,
      id = "30000000-0000-4000-8000-000000000101",
      patientId = PATIENT_SUNITA_ID,
      patientName = "Sunita Devi",
      visitType = "ANC High-Risk Screening",
      bpSys = 138,
      bpDia = 88,
      rbs = 110,
      tempF = 98.4,
      spo2 = 98,
      hb = 10.2,
      symptomsJson = """["fatigue"]""",
      notes = "Baseline ANC check normal.",
      riskLevel = "NORMAL",
      riskScore = 0.0,
      reasonsJson = """[]""",
      recordedAt = isoDaysAgo(6, "10:15:00"),
      syncStatus = "SYNCED",
      lastError = null,
    )
    insertVisit(
      db,
      id = "30000000-0000-4000-8000-000000000102",
      patientId = PATIENT_SUNITA_ID,
      patientName = "Sunita Devi",
      visitType = "BP Follow-up",
      bpSys = 148,
      bpDia = 94,
      rbs = 114,
      tempF = 98.6,
      spo2 = 98,
      hb = 9.8,
      symptomsJson = """["headache"]""",
      notes = "Mild headache noted; advised rest and salt reduction.",
      riskLevel = "WARNING",
      riskScore = 1.5,
      reasonsJson = """["Blood Pressure: 148/94 mmHg (Rule ≥ 140/90)"]""",
      recordedAt = isoDaysAgo(2, "14:20:00"),
      syncStatus = "SYNCED",
      lastError = null,
    )
    insertVisit(
      db,
      id = "30000000-0000-4000-8000-000000000103",
      patientId = PATIENT_SUNITA_ID,
      patientName = "Sunita Devi",
      visitType = "Urgent ANC Visit",
      bpSys = 170,
      bpDia = 112,
      rbs = 118,
      tempF = 98.6,
      spo2 = 97,
      hb = 9.4,
      symptomsJson = """["headache","swelling"]""",
      notes = "Pedal swelling and severe headache with elevated BP.",
      riskLevel = "CRITICAL",
      riskScore = 4.5,
      reasonsJson = """["Blood Pressure: 170/112 mmHg (Rule ≥ 160/100)","Danger Signs: Swelling, Headache"]""",
      recordedAt = isoDaysAgo(0, "09:42:00"),
      syncStatus = "PENDING_SYNC",
      lastError = null,
    )
    insertVisit(
      db,
      id = "30000000-0000-4000-8000-000000000104",
      patientId = PATIENT_AARAV_ID,
      patientName = "Aarav Kumar",
      visitType = "Pediatric Fever Check",
      bpSys = null,
      bpDia = null,
      rbs = null,
      tempF = 101.6,
      spo2 = 96,
      hb = null,
      symptomsJson = """["fever","cough"]""",
      notes = "Temp 101.6 °F; hydration advised.",
      riskLevel = "WARNING",
      riskScore = 1.3,
      reasonsJson = """["Temperature: 101.6 °F (Rule ≥ 100.4 °F)"]""",
      recordedAt = isoDaysAgo(2, "11:20:00"),
      syncStatus = "SYNCED",
      lastError = null,
    )
    insertVisit(
      db,
      id = "30000000-0000-4000-8000-000000000105",
      patientId = PATIENT_KAVITA_ID,
      patientName = "Kavita Sharma",
      visitType = "Diabetes Screening",
      bpSys = 128,
      bpDia = 82,
      rbs = 218,
      tempF = 98.5,
      spo2 = 99,
      hb = 11.4,
      symptomsJson = """["weakness"]""",
      notes = "Random blood sugar 218 mg/dL.",
      riskLevel = "WARNING",
      riskScore = 1.0,
      reasonsJson = """["Blood Sugar: 218 mg/dL (Rule ≥ 200 mg/dL)"]""",
      recordedAt = isoDaysAgo(6, "08:50:00"),
      syncStatus = "SYNCED",
      lastError = null,
    )
    insertVisit(
      db,
      id = "30000000-0000-4000-8000-000000000106",
      patientId = PATIENT_RAM_PRASAD_ID,
      patientName = "Ram Prasad",
      visitType = "Routine Elderly Follow-up",
      bpSys = 124,
      bpDia = 78,
      rbs = 104,
      tempF = 98.2,
      spo2 = 98,
      hb = 12.1,
      symptomsJson = """[]""",
      notes = "Routine BP normal.",
      riskLevel = "NORMAL",
      riskScore = 0.0,
      reasonsJson = """[]""",
      recordedAt = isoDaysAgo(0, "07:15:00"),
      syncStatus = "SYNCED",
      lastError = null,
    )

    // Doctor Advice & Supervisor Advisories
    db.insertOrThrow(
      "advisories",
      null,
      ContentValues().apply {
        put("id", "adv-doc-1")
        put("advisory_type", "DOCTOR_ADVICE")
        put("title", "PHC Visit for Sunita Devi")
        put("title_hi", "सुनीता देवी के लिए पीएचसी विज़िट")
        put("message", "\"Please arrange a PHC visit for this patient tomorrow.\"")
        put("message_hi", "\"कृपया इस मरीज के लिए कल पीएचसी विज़िट की व्यवस्था करें।\"")
        put("author_name", "Dr. Rajesh Verma")
        put("author_role", "PHC Medical Officer")
        put("patient_id", PATIENT_SUNITA_ID)
        put("village_name", "Rampur")
        put("is_high_priority", 1)
        put("created_at", isoDaysAgo(0, "08:30:00"))
        putNull("expires_at")
        put("is_read", 0)
      },
    )
    db.insertOrThrow(
      "advisories",
      null,
      ContentValues().apply {
        put("id", "adv-sup-1")
        put("advisory_type", "SUPERVISOR_ADVISORY")
        put("title", "Village Fever Screening Drive")
        put("title_hi", "गाँव में बुखार जांच अभियान")
        put("message", "\"Fever screening is being increased in your village. Please check households as advised.\"")
        put("message_hi", "\"आपके गाँव में बुखार की जांच बढ़ाई जा रही है। कृपया सलाह के अनुसार घरों की जांच करें।\"")
        put("author_name", "ANM Supervisor")
        put("author_role", "Block Health Office")
        putNull("patient_id")
        put("village_name", "Rampur")
        put("is_high_priority", 0)
        put("created_at", isoDaysAgo(1, "16:00:00"))
        put("expires_at", isoDaysAhead(6))
        put("is_read", 1)
      },
    )
    db.insertOrThrow(
      "advisories",
      null,
      ContentValues().apply {
        put("id", "adv-doc-2")
        put("advisory_type", "DOCTOR_ADVICE")
        put("title", "Follow-up Blood Sugar Check — Kavita Sharma")
        put("title_hi", "कविता शर्मा की शुगर की दोबारा जांच")
        put("message", "\"Repeat RBS measurement and encourage balanced low-sugar meals.\"")
        put("message_hi", "\"रक्त शर्करा की दोबारा जांच करें और कम चीनी वाले संतुलित आहार की सलाह दें।\"")
        put("author_name", "Dr. Rajesh Verma")
        put("author_role", "PHC Medical Officer")
        put("patient_id", PATIENT_KAVITA_ID)
        put("village_name", "Rampur")
        put("is_high_priority", 0)
        put("created_at", isoDaysAgo(2, "12:00:00"))
        putNull("expires_at")
        put("is_read", 0)
      },
    )

    // Initial sync queue matching App_Design/11 & 12
    insertSyncQueue(
      db,
      id = "sq-sunita-visit",
      recordType = "VISIT",
      recordId = "30000000-0000-4000-8000-000000000103",
      title = "Sunita Devi • Visit",
      subtitle = "Waiting for network",
      status = "PENDING_SYNC",
      attemptCount = 0,
      lastError = null,
      updatedAt = isoDaysAgo(0, "09:42:00"),
    )
    insertSyncQueue(
      db,
      id = "sq-sunita-patient",
      recordType = "PATIENT",
      recordId = PATIENT_SUNITA_ID,
      title = "Sunita Devi • Patient Profile",
      subtitle = "House #14 • Queued locally",
      status = "PENDING_SYNC",
      attemptCount = 0,
      lastError = null,
      updatedAt = isoDaysAgo(0, "09:41:00"),
    )
    insertSyncQueue(
      db,
      id = "sq-house14-reg",
      recordType = "FAMILY",
      recordId = FAMILY_RAMPRASAD_ID,
      title = "House #14 • Registration",
      subtitle = "HH-RMP-014 • Upload interrupted",
      status = "SYNC_FAILED",
      attemptCount = 1,
      lastError = "Connection timed out before server acknowledgment. Record remains safely queued locally.",
      updatedAt = isoDaysAgo(0, "09:15:00"),
    )
    insertSyncQueue(
      db,
      id = "sq-ramprasad-visit",
      recordType = "VISIT",
      recordId = "30000000-0000-4000-8000-000000000106",
      title = "Ram Prasad • Follow-up",
      subtitle = "Server confirmed",
      status = "SYNCED",
      attemptCount = 1,
      lastError = null,
      updatedAt = isoDaysAgo(0, "07:15:00"),
    )
  }

  private fun insertFamily(
    db: SQLiteDatabase,
    id: String,
    code: String,
    villageId: String,
    villageName: String,
    headName: String,
    houseNumber: String,
    locality: String,
    phone: String?,
    createdAt: String,
    updatedAt: String,
    syncStatus: String,
  ) {
    db.insertOrThrow(
      "families",
      null,
      ContentValues().apply {
        put("id", id)
        put("household_code", code)
        put("village_id", villageId)
        put("village_name", villageName)
        put("head_name", headName)
        put("house_number", houseNumber)
        put("locality", locality)
        put("phone", phone)
        put("created_by", DEMO_USER_ID)
        put("created_at", createdAt)
        put("updated_at", updatedAt)
        put("sync_status", syncStatus)
      },
    )
  }

  private fun insertPatient(
    db: SQLiteDatabase,
    id: String,
    familyId: String,
    villageId: String,
    villageName: String,
    houseNumber: String,
    fullName: String,
    ageYears: Int,
    ageMonths: Int?,
    gender: String,
    categoriesJson: String,
    isPregnant: Int,
    gestationWeeks: Int?,
    riskLevel: String,
    referralStatus: String,
    latestReason: String,
    lastVisitAt: String,
    nextFollowUpAt: String,
    followUpNote: String,
    createdAt: String,
    updatedAt: String,
    syncStatus: String,
  ) {
    db.insertOrThrow(
      "patients",
      null,
      ContentValues().apply {
        put("id", id)
        put("family_id", familyId)
        put("village_id", villageId)
        put("village_name", villageName)
        put("house_number", houseNumber)
        put("full_name", fullName)
        put("age_years", ageYears)
        if (ageMonths != null) put("age_months", ageMonths) else putNull("age_months")
        put("gender", gender)
        put("categories_json", categoriesJson)
        put("is_pregnant", isPregnant)
        if (gestationWeeks != null) put("gestation_weeks", gestationWeeks) else putNull("gestation_weeks")
        put("risk_level", riskLevel)
        put("referral_status", referralStatus)
        put("latest_reason", latestReason)
        put("asha_name", "Kavita Demo Worker")
        put("last_visit_at", lastVisitAt)
        put("next_follow_up_at", nextFollowUpAt)
        put("follow_up_note", followUpNote)
        put("created_at", createdAt)
        put("updated_at", updatedAt)
        put("sync_status", syncStatus)
      },
    )
  }

  private fun insertVisit(
    db: SQLiteDatabase,
    id: String,
    patientId: String,
    patientName: String,
    visitType: String,
    bpSys: Int?,
    bpDia: Int?,
    rbs: Int?,
    tempF: Double?,
    spo2: Int?,
    hb: Double?,
    symptomsJson: String,
    notes: String?,
    riskLevel: String,
    riskScore: Double,
    reasonsJson: String,
    recordedAt: String,
    syncStatus: String,
    lastError: String?,
  ) {
    db.insertOrThrow(
      "visits",
      null,
      ContentValues().apply {
        put("id", id)
        put("patient_id", patientId)
        put("patient_name", patientName)
        put("village_id", "00000000-0000-4000-9000-000000000020")
        put("recorded_by", DEMO_USER_ID)
        put("device_id", "22222222-2222-4222-8222-222222222600")
        put("visit_type", visitType)
        if (bpSys != null) put("bp_systolic", bpSys) else putNull("bp_systolic")
        if (bpDia != null) put("bp_diastolic", bpDia) else putNull("bp_diastolic")
        if (rbs != null) put("blood_sugar_rbs", rbs) else putNull("blood_sugar_rbs")
        if (tempF != null) put("temperature_f", tempF) else putNull("temperature_f")
        if (spo2 != null) put("spo2", spo2) else putNull("spo2")
        if (hb != null) put("hemoglobin", hb) else putNull("hemoglobin")
        putNull("respiratory_rate")
        putNull("watery_stools_24h")
        put("symptoms_json", symptomsJson)
        put("notes", notes)
        put("risk_level", riskLevel)
        put("risk_score", riskScore)
        put("risk_reasons_json", reasonsJson)
        put("rule_version", "1.0.0")
        put("recorded_at", recordedAt)
        put("sync_status", syncStatus)
        if (lastError != null) put("last_sync_error", lastError) else putNull("last_sync_error")
        put("retry_count", 0)
      },
    )
  }

  private fun insertSyncQueue(
    db: SQLiteDatabase,
    id: String,
    recordType: String,
    recordId: String,
    title: String,
    subtitle: String,
    status: String,
    attemptCount: Int,
    lastError: String?,
    updatedAt: String,
  ) {
    db.insertOrThrow(
      "sync_queue",
      null,
      ContentValues().apply {
        put("id", id)
        put("record_type", recordType)
        put("record_id", recordId)
        put("title", title)
        put("subtitle", subtitle)
        put("status", status)
        put("attempt_count", attemptCount)
        if (lastError != null) put("last_error", lastError) else putNull("last_error")
        put("next_retry_at_ms", 0L)
        put("created_at", updatedAt)
        put("updated_at", updatedAt)
      },
    )
  }
}
