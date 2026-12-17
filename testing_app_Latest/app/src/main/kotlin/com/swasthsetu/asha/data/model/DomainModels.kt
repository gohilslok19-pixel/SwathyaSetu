package com.swasthsetu.asha.data.model

import kotlinx.serialization.Serializable

enum class AppLanguage(val code: String, val displayLabel: String) {
  EN("en", "EN"),
  HI("hi", "हिंदी"),
}

enum class RiskLevel(val apiName: String) {
  NORMAL("LOW"),
  WARNING("MEDIUM"),
  CRITICAL("HIGH");

  companion object {
    fun fromAny(value: String?): RiskLevel =
      when (value?.trim()?.uppercase()) {
        "CRITICAL", "HIGH", "RED" -> CRITICAL
        "WARNING", "MEDIUM", "AMBER" -> WARNING
        else -> NORMAL
      }
  }
}

enum class SyncStatus(val apiName: String) {
  LOCAL_ONLY("pending"),
  PENDING_SYNC("pending"),
  SYNCED("synced"),
  SYNC_FAILED("failed");

  companion object {
    fun fromAny(value: String?): SyncStatus =
      when (value?.trim()?.uppercase()) {
        "SYNCED" -> SYNCED
        "SYNC_FAILED", "FAILED" -> SYNC_FAILED
        "PENDING_SYNC", "PENDING" -> PENDING_SYNC
        else -> LOCAL_ONLY
      }
  }
}

enum class ReferralStatus(val label: String) {
  NEW("New"),
  REVIEWED("Reviewed"),
  REFERRED("Referred"),
  TREATED("Treated");

  companion object {
    fun fromAny(value: String?): ReferralStatus =
      entries.firstOrNull { it.name.equals(value?.trim(), ignoreCase = true) } ?: NEW
  }
}

enum class Gender(val code: String) {
  F("F"),
  M("M"),
  O("O");

  companion object {
    fun fromCode(code: String?): Gender =
      entries.firstOrNull { it.code.equals(code?.trim(), ignoreCase = true) } ?: F
  }
}

enum class PatientCategory(
  val id: String,
  val labelEn: String,
  val labelHi: String,
) {
  PREGNANT("pregnant", "Pregnant", "गर्भवती"),
  CHILD_UNDER_5("child_under_5", "Child Under 5", "5 वर्ष से कम"),
  ELDERLY("elderly", "Elderly (60+)", "बुजुर्ग (60+)"),
  HIGH_BP("high_bp", "High BP", "उच्च रक्तचाप"),
  DIABETES("diabetes", "Diabetes", "मधुमेह"),
  TB("tb", "TB Care", "टीबी देखभाल"),
  GENERAL("general", "General Screening", "सामान्य जांच");

  fun localizedLabel(language: AppLanguage): String =
    if (language == AppLanguage.HI) labelHi else labelEn

  companion object {
    fun fromId(id: String): PatientCategory? =
      entries.firstOrNull { it.id.equals(id.trim(), ignoreCase = true) }
  }
}

enum class DataSourceMode {
  MOCK,
  API,
}

enum class AdvisoryType {
  DOCTOR_ADVICE,
  SUPERVISOR_ADVISORY,
}

enum class FollowUpBucket {
  OVERDUE,
  DUE_TODAY,
  UPCOMING,
}

@Serializable
data class UserProfile(
  val id: String,
  val workerCode: String,
  val email: String,
  val fullName: String,
  val role: String,
  val villageId: String,
  val villageName: String,
  val phcName: String,
  val phcPhone: String,
  val isDemoUser: Boolean = true,
)

data class Household(
  val id: String,
  val householdCode: String,
  val villageId: String,
  val villageName: String,
  val headName: String,
  val houseNumber: String,
  val locality: String,
  val phone: String?,
  val createdBy: String,
  val createdAt: String,
  val updatedAt: String,
  val syncStatus: SyncStatus,
  val photoPath: String? = null,
)

data class Patient(
  val id: String,
  val familyId: String,
  val villageId: String,
  val villageName: String,
  val houseNumber: String,
  val fullName: String,
  val ageYears: Int,
  val ageMonths: Int?,
  val gender: Gender,
  val categories: List<PatientCategory>,
  val isPregnant: Boolean,
  val gestationWeeks: Int?,
  val riskLevel: RiskLevel,
  val referralStatus: ReferralStatus,
  val latestReason: String?,
  val ashaName: String,
  val lastVisitAt: String?,
  val nextFollowUpAt: String?,
  val followUpNote: String?,
  val createdAt: String,
  val updatedAt: String,
  val syncStatus: SyncStatus,
  val photoPath: String? = null,
)

data class HealthVisit(
  val id: String,
  val patientId: String,
  val patientName: String,
  val villageId: String,
  val recordedBy: String,
  val deviceId: String,
  val visitType: String,
  val bpSystolic: Int?,
  val bpDiastolic: Int?,
  val bloodSugarRbs: Int?,
  val temperatureF: Double?,
  val spo2: Int?,
  val hemoglobin: Double?,
  val respiratoryRate: Int?,
  val wateryStools24h: Int?,
  val symptoms: List<String>,
  val notes: String?,
  val riskLevel: RiskLevel,
  val riskScore: Double,
  val riskReasons: List<String>,
  val ruleVersion: String,
  val recordedAt: String,
  val syncStatus: SyncStatus,
  val lastSyncError: String?,
  val retryCount: Int,
)

data class AdvisoryItem(
  val id: String,
  val type: AdvisoryType,
  val title: String,
  val titleHi: String,
  val message: String,
  val messageHi: String,
  val authorName: String,
  val authorRole: String,
  val patientId: String?,
  val villageName: String,
  val isHighPriority: Boolean,
  val createdAt: String,
  val expiresAt: String?,
  val isRead: Boolean,
)

data class FollowUpItem(
  val patient: Patient,
  val dueLabel: String,
  val reason: String,
  val bucket: FollowUpBucket,
)

data class SyncActivityItem(
  val id: String,
  val recordType: String,
  val recordId: String,
  val title: String,
  val subtitle: String,
  val status: SyncStatus,
  val attemptCount: Int,
  val errorMessage: String?,
  val timestampLabel: String,
  val updatedAt: String,
)

data class SyncSummary(
  val pendingCount: Int,
  val syncedCount: Int,
  val failedCount: Int,
  val lastSyncedAtLabel: String,
  val activities: List<SyncActivityItem>,
)

data class DailyVisitCount(
  val dayShortLabel: String,
  val count: Int,
)

data class PerformanceMetrics(
  val visitsThisWeek: Int,
  val householdsScreened: Int,
  val totalHouseholdsTarget: Int,
  val coveragePercent: Int,
  val followUpsCompleted: Int,
  val followUpsTotal: Int,
  val dailyCounts: List<DailyVisitCount>,
)

data class DashboardSnapshot(
  val user: UserProfile,
  val todaysFollowUpsCount: Int,
  val highRiskCount: Int,
  val visitsCompletedCount: Int,
  val pendingSyncCount: Int,
  val attentionPatients: List<Patient>,
  val latestDoctorAdvice: AdvisoryItem?,
  val latestSupervisorAdvisory: AdvisoryItem?,
  val unreadAlertsCount: Int,
)

data class PatientDetailSnapshot(
  val patient: Patient,
  val household: Household?,
  val visits: List<HealthVisit>,
  val doctorAdvice: AdvisoryItem?,
)
