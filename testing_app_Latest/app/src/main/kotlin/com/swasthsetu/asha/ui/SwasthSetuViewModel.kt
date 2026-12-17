package com.swasthsetu.asha.ui

import android.app.Application
import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.swasthsetu.asha.SwasthSetuApp
import com.swasthsetu.asha.data.local.AuthLocalState
import com.swasthsetu.asha.data.model.AdvisoryItem
import com.swasthsetu.asha.data.model.AppLanguage
import com.swasthsetu.asha.data.model.DashboardSnapshot
import com.swasthsetu.asha.data.model.DataSourceMode
import com.swasthsetu.asha.data.model.FollowUpItem
import com.swasthsetu.asha.data.model.Gender
import com.swasthsetu.asha.data.model.HealthVisit
import com.swasthsetu.asha.data.model.Household
import com.swasthsetu.asha.data.model.Patient
import com.swasthsetu.asha.data.model.PatientCategory
import com.swasthsetu.asha.data.model.PatientDetailSnapshot
import com.swasthsetu.asha.data.model.PerformanceMetrics
import com.swasthsetu.asha.data.model.SyncSummary
import com.swasthsetu.asha.domain.risk.RiskEvaluationOutput
import com.swasthsetu.asha.domain.risk.VisitRiskInput
import com.swasthsetu.asha.security.LockoutState
import com.swasthsetu.asha.security.PinSecurityManager
import com.swasthsetu.asha.security.PinVerificationResult
import java.util.UUID
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class SwasthUiState(
  val auth: AuthLocalState,
  val isOnline: Boolean,
  val dashboard: DashboardSnapshot,
  val households: List<Household>,
  val patients: List<Patient>,
  val allVisits: List<HealthVisit>,
  val advisories: List<AdvisoryItem>,
  val followUps: List<FollowUpItem>,
  val syncSummary: SyncSummary,
  val performance: PerformanceMetrics,
  val localStorageLabel: String,
  val isSyncing: Boolean = false,
  val lastSyncOutcomeMessage: String? = null,
  val pendingPinSetupAfterLogin: Boolean = false,
  val previewLockWarningActive: Boolean = false,
)

class SwasthSetuViewModel(application: Application) : AndroidViewModel(application) {
  private val app = application as SwasthSetuApp
  private val repo = app.repository
  private val riskEngine = app.riskEngine
  private val pinManager = app.pinSecurityManager
  private val syncCoordinator = app.syncCoordinator

  private val _uiState = MutableStateFlow(loadFreshState(isOnline = detectDeviceOnline(application)))
  val uiState: StateFlow<SwasthUiState> = _uiState.asStateFlow()

  private fun loadFreshState(
    isOnline: Boolean = _uiStateOrNull()?.isOnline ?: detectDeviceOnline(app),
    pendingPinSetup: Boolean = _uiStateOrNull()?.pendingPinSetupAfterLogin ?: false,
    previewWarning: Boolean = _uiStateOrNull()?.previewLockWarningActive ?: false,
    syncMsg: String? = _uiStateOrNull()?.lastSyncOutcomeMessage,
  ): SwasthUiState {
    return SwasthUiState(
      auth = repo.getAuthState(),
      isOnline = isOnline,
      dashboard = repo.getDashboardSnapshot(),
      households = repo.getAllHouseholds(),
      patients = repo.getAllPatients(),
      allVisits = repo.getAllVisits(),
      advisories = repo.getAdvisories(),
      followUps = repo.getFollowUps(),
      syncSummary = repo.getSyncSummary(),
      performance = repo.getPerformanceMetrics(),
      localStorageLabel = repo.getLocalStorageUsageLabel(),
      pendingPinSetupAfterLogin = pendingPinSetup,
      previewLockWarningActive = previewWarning,
      lastSyncOutcomeMessage = syncMsg,
    )
  }

  private fun _uiStateOrNull(): SwasthUiState? =
    try {
      _uiState.value
    } catch (_: Throwable) {
      null
    }

  fun refreshAll() {
    _uiState.update { current ->
      loadFreshState(
        isOnline = current.isOnline,
        pendingPinSetup = current.pendingPinSetupAfterLogin,
        previewWarning = current.previewLockWarningActive,
        syncMsg = current.lastSyncOutcomeMessage,
      )
    }
  }

  fun determineInitialRoute(): Any {
    val auth = repo.getAuthState()
    return when {
      auth.activeUser == null || auth.sessionToken.isNullOrBlank() -> com.swasthsetu.asha.LoginRoute
      !auth.hasPinConfigured -> com.swasthsetu.asha.LoginRoute
      else -> com.swasthsetu.asha.PinUnlockRoute
    }
  }

  fun shouldRequirePinOnResume(): Boolean {
    val auth = repo.getAuthState()
    if (auth.activeUser == null || !auth.hasPinConfigured) return false
    return pinManager.shouldAutoLock(auth.lastActiveMs)
  }

  fun touchActivity() {
    repo.touchLastActive()
  }

  fun setLanguage(language: AppLanguage) {
    repo.setLanguage(language)
    refreshAll()
  }

  fun toggleOnlineSimulated() {
    val next = !_uiState.value.isOnline
    _uiState.update { it.copy(isOnline = next) }
    if (next) {
      runSyncNow(silent = true)
    }
  }

  fun loginWithCredentials(workerIdOrEmail: String, password: String): Result<Boolean> {
    val cleanedId = workerIdOrEmail.trim()
    if (cleanedId.isEmpty() || password.trim().length < 4) {
      return Result.failure(IllegalArgumentException("Please enter your Worker ID / Email and password."))
    }
    val demoUser = repo.getDefaultDemoUser()
    val resolvedUser =
      if (
        cleanedId.equals(demoUser.workerCode, ignoreCase = true) ||
          cleanedId.equals(demoUser.email, ignoreCase = true)
      ) {
        demoUser
      } else {
        val stableEmail = if ("@" in cleanedId) cleanedId.lowercase() else "${cleanedId.lowercase()}@swasthsetu.demo"
        repo.findUserByEmail(stableEmail)
          ?: demoUser.copy(
            id = "usr-${UUID.nameUUIDFromBytes(stableEmail.toByteArray())}",
            workerCode = cleanedId.uppercase(),
            email = stableEmail,
          )
      }
    repo.saveOnlineSession(resolvedUser, "offline-jwt-${UUID.randomUUID()}")
    val hasPin = repo.getAuthState().hasPinConfigured
    _uiState.update {
      loadFreshState(
        isOnline = true,
        pendingPinSetup = !hasPin,
      )
    }
    return Result.success(!hasPin)
  }

  fun completePinSetup(pin: String): Boolean {
    if (!pinManager.isValidPinFormat(pin)) return false
    val hash = pinManager.hashPin(pin)
    repo.savePinHash(hash)
    _uiState.update {
      loadFreshState(
        isOnline = it.isOnline,
        pendingPinSetup = false,
      )
    }
    return true
  }

  fun verifyPin(pin: String): PinVerificationResult {
    val auth = repo.getAuthState()
    val stored = auth.pinHash ?: return PinVerificationResult.Invalid(0, PinSecurityManager.MAX_ATTEMPTS, auth.lockoutState)
    val result = pinManager.verifyPin(pin, stored, auth.lockoutState)
    when (result) {
      is PinVerificationResult.Success -> {
        repo.updateLockoutState(LockoutState())
        repo.touchLastActive()
        _uiState.update { loadFreshState(previewWarning = false) }
      }
      is PinVerificationResult.Invalid -> {
        repo.updateLockoutState(result.nextState)
        refreshAll()
      }
      is PinVerificationResult.Locked -> {
        repo.updateLockoutState(result.nextState)
        refreshAll()
      }
    }
    return result
  }

  fun togglePreviewLockWarning() {
    _uiState.update { it.copy(previewLockWarningActive = !it.previewLockWarningActive) }
  }

  fun reconnectOnlineFlow() {
    _uiState.update { it.copy(pendingPinSetupAfterLogin = false, previewLockWarningActive = false) }
  }

  fun resetPinAndReconnect() {
    repo.clearPinForActiveUser()
    repo.logoutSession()
    _uiState.update {
      loadFreshState(
        pendingPinSetup = false,
        previewWarning = false,
        syncMsg = null,
      )
    }
  }

  fun logout() {
    repo.logoutSession()
    _uiState.update {
      loadFreshState(
        pendingPinSetup = false,
        previewWarning = false,
        syncMsg = null,
      )
    }
  }

  fun registerHousehold(
    headName: String,
    houseNumber: String,
    villageName: String,
    locality: String,
    phone: String?,
  ): Household {
    val created = repo.registerHousehold(headName, houseNumber, villageName, locality, phone)
    refreshAll()
    return created
  }

  fun addMember(
    familyId: String,
    fullName: String,
    ageYears: Int,
    ageMonths: Int?,
    gender: Gender,
    categories: List<PatientCategory>,
    gestationWeeks: Int?,
    photoPath: String? = null,
  ): Patient {
    val created =
      repo.addMemberToHousehold(
        familyId,
        fullName,
        ageYears,
        ageMonths,
        gender,
        categories,
        gestationWeeks,
        photoPath,
      )
    refreshAll()
    return created
  }

  fun updatePatientPhoto(patientId: String, newPhotoPath: String?) {
    val existing = repo.getPatientById(patientId)?.photoPath
    if (existing != null && existing != newPhotoPath) {
      com.swasthsetu.asha.data.local.PatientPhotoStorage.deletePhotoFile(existing)
    }
    repo.updatePatientPhoto(patientId, newPhotoPath)
    refreshAll()
  }

  fun getHousehold(familyId: String): Household? = repo.getHouseholdById(familyId)

  fun getMembersForFamily(familyId: String): List<Patient> = repo.getPatientsInFamily(familyId)

  fun getPatientDetail(patientId: String): PatientDetailSnapshot? = repo.getPatientDetail(patientId)

  fun getVisitById(visitId: String): HealthVisit? = repo.getVisitById(visitId)

  fun getRuleVersion(): String = riskEngine.config.version

  fun evaluateRisk(input: VisitRiskInput): RiskEvaluationOutput = riskEngine.evaluate(input)

  fun saveVisit(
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
  ): Pair<HealthVisit, RiskEvaluationOutput> {
    val evaluation = riskEngine.evaluate(
      VisitRiskInput(
        bpSystolic = bpSystolic,
        bpDiastolic = bpDiastolic,
        bloodSugarRbs = bloodSugarRbs,
        temperatureF = temperatureF,
        spo2 = spo2,
        hemoglobin = hemoglobin,
        respiratoryRate = respiratoryRate,
        wateryStools24h = wateryStools24h,
        symptomIds = symptomIds,
        isPregnant = patient.isPregnant,
        isChildUnder5 = patient.ageYears < 5 || patient.categories.contains(PatientCategory.CHILD_UNDER_5),
      ),
    )
    val saved = repo.recordHealthVisit(
      patient = patient,
      visitType = visitType,
      bpSystolic = bpSystolic,
      bpDiastolic = bpDiastolic,
      bloodSugarRbs = bloodSugarRbs,
      temperatureF = temperatureF,
      spo2 = spo2,
      hemoglobin = hemoglobin,
      respiratoryRate = respiratoryRate,
      wateryStools24h = wateryStools24h,
      symptomIds = symptomIds,
      notes = notes,
      riskOutput = evaluation,
    )
    refreshAll()
    if (_uiState.value.isOnline) {
      runSyncNow(silent = true)
    }
    return saved to evaluation
  }

  fun markPatientReferred(patientId: String) {
    repo.markPatientReferred(patientId)
    refreshAll()
  }

  fun markFollowUpChecked(patientId: String) {
    repo.markFollowUpCheckedToday(patientId)
    refreshAll()
  }

  fun markAdvisoryRead(advisoryId: String) {
    repo.markAdvisoryRead(advisoryId)
    refreshAll()
  }

  fun updateSyncConfig(mode: DataSourceMode, apiUrl: String, simulateFailure: Boolean) {
    repo.updateSyncPreferences(mode, apiUrl, simulateFailure)
    refreshAll()
  }

  fun setVoiceInputEnabled(enabled: Boolean) {
    repo.setVoiceInputEnabled(enabled)
    refreshAll()
  }

  fun runSyncNow(silent: Boolean = false) {
    viewModelScope.launch {
      _uiState.update { it.copy(isSyncing = true) }
      val outcome = syncCoordinator.syncPending(isOnline = _uiState.value.isOnline)
      _uiState.update {
        loadFreshState(
          isOnline = it.isOnline,
          syncMsg = if (silent && outcome.skippedOffline) it.lastSyncOutcomeMessage else outcome.message,
        ).copy(isSyncing = false)
      }
    }
  }

  fun retryFailedRecordNow(recordId: String) {
    repo.resetFailedItemToPending(recordId)
    refreshAll()
    runSyncNow(silent = false)
  }

  fun keepInPendingQueue(recordId: String) {
    repo.resetFailedItemToPending(recordId)
    refreshAll()
  }

  private fun detectDeviceOnline(context: Context): Boolean {
    return runCatching {
      val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
      val active = cm?.activeNetwork ?: return@runCatching false
      val caps = cm.getNetworkCapabilities(active) ?: return@runCatching false
      caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
    }.getOrDefault(false)
  }
}
