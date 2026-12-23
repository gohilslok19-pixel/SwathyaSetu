package com.swasthsetu.asha.data.sync

import com.swasthsetu.asha.data.local.LocalDatabaseRepository
import com.swasthsetu.asha.data.model.DataSourceMode
import com.swasthsetu.asha.data.model.HealthVisit
import com.swasthsetu.asha.data.model.Household
import com.swasthsetu.asha.data.model.Patient
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL
import java.time.Instant
import java.util.UUID
import kotlin.math.min
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put

@Serializable
data class SyncFamilyPayload(
  val id: String,
  val village_id: String,
  val household_code: String = "",
  val head_name: String,
  val ward: String,
  val phone: String? = null,
  val created_by: String,
  val updated_at: String,
)

@Serializable
data class SyncPatientPayload(
  val id: String,
  val family_id: String,
  val village_id: String,
  val full_name: String,
  val age_years: Int,
  val age_months: Int? = null,
  val gender: String,
  val is_pregnant: Boolean,
  val gestation_weeks: Int? = null,
  val risk_level: String,
  val referral_status: String,
  val latest_reason: String? = null,
  val created_at: String,
  val updated_at: String,
)

@Serializable
data class SyncVisitPayload(
  val id: String,
  val patient_id: String,
  val household_id: String? = null,
  val village_id: String,
  val recorded_by: String,
  val device_id: String,
  val bp_systolic: Int? = null,
  val bp_diastolic: Int? = null,
  val blood_sugar_rbs: Int? = null,
  val temperature_f: Double? = null,
  val spo2: Int? = null,
  val hemoglobin: Double? = null,
  val respiratory_rate: Int? = null,
  val watery_stools_24h: Int? = null,
  val symptoms: List<String>,
  val notes: String? = null,
  val risk_level: String,
  val risk_reasons: List<String>,
  val recorded_at: String,
)

@Serializable
data class SyncPushRequestDto(
  val device_id: String,
  val families: List<SyncFamilyPayload>,
  val patients: List<SyncPatientPayload>,
  val visits: List<SyncVisitPayload>,
)

@Serializable
data class SyncFailedItemDto(
  val id: String,
  val reason: String,
)

@Serializable
data class SyncPushDataDto(
  val accepted_ids: List<String> = emptyList(),
  val failed: List<SyncFailedItemDto> = emptyList(),
  val server_time: String = "",
)

@Serializable
data class SyncPushEnvelopeDto(
  val success: Boolean,
  val data: SyncPushDataDto? = null,
  val error: SyncErrorDto? = null,
)

@Serializable
data class SyncErrorDto(
  val code: String = "SYNC_ERROR",
  val message: String = "Sync request failed",
)

data class OnlineAuthResult(
  val ok: Boolean,
  val accessToken: String? = null,
  val fullName: String? = null,
  val primaryVillageId: String? = null,
  val errorMessage: String? = null,
)

data class BackendBootstrapResult(
  val ok: Boolean,
  val activeRuleVersion: String? = null,
  val activeRuleChecksum: String? = null,
  val priorityAlertCount: Int = 0,
  val errorMessage: String? = null,
)

data class SyncRunOutcome(
  val acceptedCount: Int,
  val failedCount: Int,
  val skippedOffline: Boolean,
  val message: String,
)

/**
 * Pure retry & batch planner testable on JVM without Android dependencies.
 */
object SyncBatchPlanner {
  const val MAX_BATCH_SIZE = 50

  fun computeBackoffMs(attemptCount: Int): Long {
    val capped = min(attemptCount.coerceAtLeast(1), 6)
    return (2_000L shl (capped - 1)).coerceAtMost(60_000L)
  }

  /**
   * Orders pending IDs in foreign-key dependency order: families -> patients -> visits.
   */
  fun <T> chunkBounded(items: List<T>, batchSize: Int = MAX_BATCH_SIZE): List<List<T>> =
    items.chunked(batchSize.coerceIn(1, MAX_BATCH_SIZE))
}

interface SyncTransport {
  suspend fun pushBatch(
    baseUrl: String,
    token: String?,
    payload: SyncPushRequestDto,
    simulateFailure: Boolean,
  ): SyncPushEnvelopeDto

  suspend fun loginOnline(
    baseUrl: String,
    identifier: String,
    password: String,
  ): OnlineAuthResult = OnlineAuthResult(ok = false, errorMessage = "Offline/mock transport")

  suspend fun fetchBootstrap(
    baseUrl: String,
    token: String,
    ruleVersion: String,
    ruleChecksum: String,
  ): BackendBootstrapResult = BackendBootstrapResult(ok = false, errorMessage = "Offline/mock transport")

  suspend fun checkBackendReady(baseUrl: String): Boolean = false
}

class DefaultSyncTransport : SyncTransport {
  private val json = Json {
    ignoreUnknownKeys = true
    encodeDefaults = true
  }

  override suspend fun loginOnline(
    baseUrl: String,
    identifier: String,
    password: String,
  ): OnlineAuthResult =
    withContext(Dispatchers.IO) {
      if (baseUrl.startsWith("mock://")) {
        return@withContext OnlineAuthResult(ok = false, errorMessage = "Mock mode active")
      }
      val cleanBase = baseUrl.trimEnd('/')
      val reqJson = buildJsonObject {
        put("identifier", identifier)
        put("password", password)
        put("surface", "ANDROID")
      }
      val (code, raw) = executeHttp("$cleanBase/api/v1/auth/login", "POST", null, reqJson.toString())
      if (code !in 200..299 || raw.isBlank()) {
        return@withContext OnlineAuthResult(ok = false, errorMessage = "Backend login HTTP $code")
      }
      return@withContext runCatching {
        val root = json.parseToJsonElement(raw).jsonObject
        val ok = root["ok"]?.jsonPrimitive?.content == "true"
        val data = root["data"]?.jsonObject
        val token = data?.get("accessToken")?.jsonPrimitive?.content
        val user = data?.get("user")?.jsonObject
        val fullName = user?.get("fullName")?.jsonPrimitive?.content
        val villageId = user?.get("assignedVillageIds")?.jsonArray?.firstOrNull()?.jsonPrimitive?.content
        if (ok && !token.isNullOrBlank()) {
          OnlineAuthResult(
            ok = true,
            accessToken = token,
            fullName = fullName,
            primaryVillageId = villageId,
          )
        } else {
          OnlineAuthResult(ok = false, errorMessage = "Invalid credentials or empty token")
        }
      }.getOrElse { e ->
        OnlineAuthResult(ok = false, errorMessage = e.message ?: "Parse failure")
      }
    }

  override suspend fun fetchBootstrap(
    baseUrl: String,
    token: String,
    ruleVersion: String,
    ruleChecksum: String,
  ): BackendBootstrapResult =
    withContext(Dispatchers.IO) {
      if (baseUrl.startsWith("mock://") || token.isBlank()) {
        return@withContext BackendBootstrapResult(ok = false, errorMessage = "No active online token")
      }
      val cleanBase = baseUrl.trimEnd('/')
      val bootUrl =
        "$cleanBase/api/v1/mobile/bootstrap?ruleVersion=${urlEncode(ruleVersion)}&ruleChecksum=${urlEncode(ruleChecksum)}"
      val (code, raw) = executeHttp(bootUrl, "GET", token, null)
      if (code !in 200..299 || raw.isBlank()) {
        return@withContext BackendBootstrapResult(ok = false, errorMessage = "Bootstrap HTTP $code")
      }
      return@withContext runCatching {
        val root = json.parseToJsonElement(raw).jsonObject
        val data = root["data"]?.jsonObject
        val bundle = data?.get("ruleBundleStatus")?.jsonObject
        val activeVersion = bundle?.get("activeRuleVersion")?.takeIf { it is JsonPrimitive }?.jsonPrimitive?.content
        val activeChecksum = bundle?.get("activeRuleChecksum")?.takeIf { it is JsonPrimitive }?.jsonPrimitive?.content

        // Also pull pending/missed priority alerts upon reconnect
        val (alertCode, alertRaw) = executeHttp("$cleanBase/api/v1/alerts/priority?status=PENDING", "GET", token, null)
        val alertCount = if (alertCode in 200..299 && alertRaw.isNotBlank()) {
          runCatching {
            json.parseToJsonElement(alertRaw).jsonObject["data"]?.jsonObject?.get("items")?.jsonArray?.size ?: 0
          }.getOrDefault(0)
        } else {
          0
        }

        BackendBootstrapResult(
          ok = true,
          activeRuleVersion = activeVersion,
          activeRuleChecksum = activeChecksum,
          priorityAlertCount = alertCount,
        )
      }.getOrElse { e ->
        BackendBootstrapResult(ok = false, errorMessage = e.message ?: "Bootstrap parse error")
      }
    }

  override suspend fun checkBackendReady(baseUrl: String): Boolean =
    withContext(Dispatchers.IO) {
      if (baseUrl.startsWith("mock://")) return@withContext false
      val cleanBase = baseUrl.trimEnd('/')
      val (code, raw) = executeHttp("$cleanBase/ready", "GET", null, null)
      code in 200..299 && raw.contains("\"ready\":true")
    }

  /**
   * Sends offline pending records to canonical Express endpoint POST /api/v1/sync/batches
   * using idempotent clientBatchUuid + clientEventUuid items (compatible with PostgreSQL SAVEPOINTs).
   */
  override suspend fun pushBatch(
    baseUrl: String,
    token: String?,
    payload: SyncPushRequestDto,
    simulateFailure: Boolean,
  ): SyncPushEnvelopeDto =
    withContext(Dispatchers.IO) {
      if (baseUrl.startsWith("mock://")) {
        return@withContext simulateMockPush(payload, simulateFailure)
      }

      val cleanBase = baseUrl.trimEnd('/')
      val nowIso = Instant.now().toString()
      val batchItems = buildJsonArray {
        for (fam in payload.families) {
          add(
            buildJsonObject {
              put("clientEventUuid", toUuidString(fam.id))
              put("entityType", "HOUSEHOLD")
              put(
                "payload",
                buildJsonObject {
                  put("villageId", toUuidString(fam.village_id))
                  put("householdLabel", fam.household_code.ifBlank { fam.id.take(32) }.take(80))
                  put("headOfHouseholdName", fam.head_name.ifBlank { "Household Head" }.take(160))
                  put("minimalAddress", fam.ward)
                }
              )
            }
          )
        }
        for (pat in payload.patients) {
          val normalizedGender =
            when (pat.gender.trim().uppercase()) {
              "M", "MALE" -> "MALE"
              "F", "FEMALE" -> "FEMALE"
              "O", "OTHER" -> "OTHER"
              else -> "UNDISCLOSED"
            }
          add(
            buildJsonObject {
              put("clientEventUuid", toUuidString(pat.id))
              put("entityType", "HOUSEHOLD_MEMBER")
              put(
                "payload",
                buildJsonObject {
                  put("householdId", toUuidString(pat.family_id))
                  put("villageId", toUuidString(pat.village_id))
                  put("fullName", pat.full_name)
                  put("approxAgeYears", pat.age_years.coerceIn(0, 130))
                  put("gender", normalizedGender)
                  put(
                    "categoryCodes",
                    buildJsonArray {
                      if (pat.is_pregnant) add(JsonPrimitive("PREGNANT"))
                      else if (pat.age_years < 5) add(JsonPrimitive("CHILD_UNDER_5"))
                      else if (pat.age_years >= 60) add(JsonPrimitive("ELDERLY"))
                      else add(JsonPrimitive("GENERAL"))
                    }
                  )
                }
              )
            }
          )
        }
        for (vis in payload.visits) {
          val resolvedHouseholdId = vis.household_id ?: vis.patient_id
          val mappedRiskCategory =
            when (vis.risk_level.uppercase()) {
              "CRITICAL", "RED" -> "CRITICAL"
              "WARNING", "ORANGE", "AMBER" -> "WARNING"
              else -> "NORMAL"
            }
          val mappedScreeningLevel =
            when (vis.risk_level.uppercase()) {
              "CRITICAL", "RED" -> "RED"
              "WARNING", "ORANGE" -> "ORANGE"
              "AMBER" -> "AMBER"
              else -> "GREEN"
            }
          add(
            buildJsonObject {
              put("clientEventUuid", toUuidString(vis.id))
              put("entityType", "HEALTH_VISIT")
              put(
                "payload",
                buildJsonObject {
                  put("patientId", toUuidString(vis.patient_id))
                  put("householdId", toUuidString(resolvedHouseholdId))
                  put("villageId", toUuidString(vis.village_id))
                  put("primaryCategoryCode", "GENERAL")
                  put("recordedAtUtc", vis.recorded_at)
                  put("originMode", "OFFLINE")
                  put(
                    "vitals",
                    buildJsonArray {
                      vis.bp_systolic?.let {
                        add(buildVitalJson("BP_SYSTOLIC", it.toDouble(), "mmHg", vis.recorded_at))
                      }
                      vis.bp_diastolic?.let {
                        add(buildVitalJson("BP_DIASTOLIC", it.toDouble(), "mmHg", vis.recorded_at))
                      }
                      vis.temperature_f?.let {
                        add(buildVitalJson("TEMPERATURE", it, "degF", vis.recorded_at))
                      }
                      vis.spo2?.let {
                        add(buildVitalJson("SPO2", it.toDouble(), "percent", vis.recorded_at))
                      }
                      vis.respiratory_rate?.let {
                        add(buildVitalJson("RESPIRATORY_RATE", it.toDouble(), "breaths/min", vis.recorded_at))
                      }
                      vis.blood_sugar_rbs?.let {
                        add(buildVitalJson("BLOOD_SUGAR", it.toDouble(), "mg/dL", vis.recorded_at))
                      }
                    }
                  )
                  put(
                    "symptoms",
                    buildJsonArray {
                      for (sym in vis.symptoms) {
                        add(
                          buildJsonObject {
                            put("symptomCode", sym)
                            put("symptomLabel", sym.replace('_', ' '))
                          }
                        )
                      }
                    }
                  )
                  put(
                    "evaluation",
                    buildJsonObject {
                      put("ruleSetId", "00000000-0000-4000-9000-000000000400")
                      put("ruleVersion", "placeholder-dev-v0")
                      put("riskCategory", mappedRiskCategory)
                      put("screeningRiskLevel", mappedScreeningLevel)
                      put("evaluationSource", "LOCAL_DEVICE")
                      put("evaluatedAtUtc", vis.recorded_at)
                      put(
                        "reasons",
                        buildJsonArray {
                          for (reason in vis.risk_reasons.ifEmpty { listOf("Routine check") }) {
                            add(
                              buildJsonObject {
                                put("reasonCode", "LOCAL_RULE")
                                put("reasonText", reason)
                              }
                            )
                          }
                        }
                      )
                    }
                  )
                }
              )
            }
          )
        }
      }

      val requestBody = buildJsonObject {
        put("clientBatchUuid", UUID.randomUUID().toString())
        put("deviceUuid", toUuidString(payload.device_id))
        put("clientAppVersion", "1.0.0")
        put("batchCreatedAtUtc", nowIso)
        put("items", batchItems)
      }.toString()

      val originalIdByEventUuid = mutableMapOf<String, String>()
      payload.families.forEach { originalIdByEventUuid[toUuidString(it.id)] = it.id }
      payload.patients.forEach { originalIdByEventUuid[toUuidString(it.id)] = it.id }
      payload.visits.forEach { originalIdByEventUuid[toUuidString(it.id)] = it.id }

      val (code, raw) = executeHttp("$cleanBase/api/v1/sync/batches", "POST", token, requestBody)
      if (raw.isBlank()) {
        return@withContext SyncPushEnvelopeDto(
          success = false,
          error = SyncErrorDto("HTTP_$code", "Server returned empty HTTP $code response"),
        )
      }

      return@withContext runCatching {
        val root = json.parseToJsonElement(raw).jsonObject
        val ok = root["ok"]?.jsonPrimitive?.content == "true"
        if (!ok) {
          val errObj = root["error"]?.jsonObject
          return@runCatching SyncPushEnvelopeDto(
            success = false,
            error = SyncErrorDto(
              code = errObj?.get("code")?.jsonPrimitive?.content ?: "HTTP_$code",
              message = errObj?.get("message")?.jsonPrimitive?.content ?: "Sync failed (HTTP $code)",
            ),
          )
        }
        val dataObj = root["data"]?.jsonObject
        val acks = dataObj?.get("acks")?.jsonArray ?: emptyList()
        val acceptedIds = mutableListOf<String>()
        val failedList = mutableListOf<SyncFailedItemDto>()
        for (ackEl in acks) {
          val ack = ackEl.jsonObject
          val evUuid = ack["clientEventUuid"]?.jsonPrimitive?.content ?: continue
          val originalId = originalIdByEventUuid[evUuid] ?: evUuid
          val st = ack["status"]?.jsonPrimitive?.content ?: "REJECTED"
          if (st == "ACCEPTED") {
            acceptedIds.add(originalId)
          } else {
            val safeMsg =
              ack["errorMessageSafe"]?.takeIf { it is JsonPrimitive }?.jsonPrimitive?.content
                ?: "Sync validation rejection ($st)"
            failedList.add(SyncFailedItemDto(id = originalId, reason = safeMsg))
          }
        }
        SyncPushEnvelopeDto(
          success = true,
          data = SyncPushDataDto(
            accepted_ids = acceptedIds,
            failed = failedList,
            server_time = Instant.now().toString(),
          ),
        )
      }.getOrElse { e ->
        SyncPushEnvelopeDto(
          success = false,
          error = SyncErrorDto("PARSE_ERROR", e.message ?: "Invalid JSON response"),
        )
      }
    }

  private fun executeHttp(
    urlString: String,
    method: String,
    token: String?,
    body: String?,
  ): Pair<Int, String> {
    return try {
      val conn = (URL(urlString).openConnection() as HttpURLConnection).apply {
        requestMethod = method
        connectTimeout = 8_000
        readTimeout = 10_000
        setRequestProperty("Content-Type", "application/json")
        if (!token.isNullOrBlank()) {
          setRequestProperty("Authorization", "Bearer $token")
        }
        if (body != null) {
          doOutput = true
        }
      }
      try {
        if (body != null) {
          OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { writer ->
            writer.write(body)
            writer.flush()
          }
        }
        val code = conn.responseCode
        val stream = if (code in 200..299) conn.inputStream else conn.errorStream
        val raw = stream?.let { BufferedReader(InputStreamReader(it, Charsets.UTF_8)).use { r -> r.readText() } } ?: ""
        code to raw
      } finally {
        conn.disconnect()
      }
    } catch (e: Exception) {
      0 to """{"ok":false,"error":{"code":"NETWORK_ERROR","message":"${e.message ?: "Unreachable"}"}}"""
    }
  }

  private fun buildVitalJson(type: String, value: Double, unit: String, measuredAtUtc: String): JsonElement =
    buildJsonObject {
      put("measurementType", type)
      put("numericValue", value)
      put("unit", unit)
      put("measuredAtUtc", measuredAtUtc)
      put("source", "DEVICE_MANUAL")
    }

  private fun toUuidString(rawId: String): String =
    runCatching { UUID.fromString(rawId).toString() }
      .getOrElse { UUID.nameUUIDFromBytes(rawId.toByteArray()).toString() }

  private fun urlEncode(value: String): String =
    java.net.URLEncoder.encode(value, "UTF-8")

  private fun simulateMockPush(
    payload: SyncPushRequestDto,
    simulateFailure: Boolean,
  ): SyncPushEnvelopeDto {
    val allIds =
      payload.families.map { it.id } + payload.patients.map { it.id } + payload.visits.map { it.id }
    val now = Instant.now().toString()
    if (simulateFailure && allIds.isNotEmpty()) {
      val failedTarget = allIds.first()
      return SyncPushEnvelopeDto(
        success = true,
        data = SyncPushDataDto(
          accepted_ids = allIds.drop(1),
          failed = listOf(
            SyncFailedItemDto(
              id = failedTarget,
              reason = "Simulated PHC gateway timeout — record kept safely on device for retry.",
            )
          ),
          server_time = now,
        ),
      )
    }
    return SyncPushEnvelopeDto(
      success = true,
      data = SyncPushDataDto(
        accepted_ids = allIds,
        failed = emptyList(),
        server_time = now,
      ),
    )
  }
}

class SyncCoordinator(
  private val repo: LocalDatabaseRepository,
  private val transport: SyncTransport = DefaultSyncTransport(),
) {

  suspend fun loginOnline(baseUrl: String, identifier: String, password: String): OnlineAuthResult =
    transport.loginOnline(baseUrl = baseUrl, identifier = identifier, password = password)

  suspend fun fetchBackendBootstrap(ruleVersion: String, ruleChecksum: String): BackendBootstrapResult {
    val auth = repo.getAuthState()
    if (auth.dataSourceMode != DataSourceMode.API || auth.sessionToken.isNullOrBlank()) {
      return BackendBootstrapResult(ok = false, errorMessage = "Offline/mock mode")
    }
    return transport.fetchBootstrap(
      baseUrl = auth.syncApiUrl,
      token = auth.sessionToken,
      ruleVersion = ruleVersion,
      ruleChecksum = ruleChecksum,
    )
  }

  suspend fun checkBackendHealth(): Boolean {
    val auth = repo.getAuthState()
    if (auth.dataSourceMode != DataSourceMode.API) return false
    return transport.checkBackendReady(auth.syncApiUrl)
  }

  suspend fun syncPending(isOnline: Boolean): SyncRunOutcome {
    if (!isOnline) {
      return SyncRunOutcome(
        acceptedCount = 0,
        failedCount = 0,
        skippedOffline = true,
        message = "Device is offline. Records stay safely queued on phone.",
      )
    }

    val pendingItems = repo.getPendingBatches(limit = SyncBatchPlanner.MAX_BATCH_SIZE)
    if (pendingItems.isEmpty()) {
      return SyncRunOutcome(
        acceptedCount = 0,
        failedCount = 0,
        skippedOffline = false,
        message = "All village records are already synced.",
      )
    }

    val auth = repo.getAuthState()
    val familyIds = pendingItems.filter { it.recordType == "FAMILY" }.map { it.recordId }.toSet()
    val patientIds = pendingItems.filter { it.recordType == "PATIENT" }.map { it.recordId }.toSet()
    val visitIds = pendingItems.filter { it.recordType == "VISIT" }.map { it.recordId }.toSet()

    val allPatients = repo.getAllPatients()
    val patientById = allPatients.associateBy { it.id }
    val visitsRaw = repo.getPendingVisitsByIds(visitIds)

    val neededPatientIds =
      (patientIds + visitsRaw.map { it.patientId }.filter { pid ->
        patientById[pid]?.syncStatus != com.swasthsetu.asha.data.model.SyncStatus.SYNCED
      }).toSet()
    val neededFamilyIds =
      (familyIds +
        neededPatientIds.mapNotNull { pid -> patientById[pid]?.familyId } +
        visitsRaw.mapNotNull { v -> patientById[v.patientId]?.familyId }).toSet()

    val families = repo.getPendingFamiliesByIds(neededFamilyIds).map { it.toDto() }
    val patients = repo.getPendingPatientsByIds(neededPatientIds).map { it.toDto() }
    val visits = visitsRaw.map { v -> v.toDto(patientById[v.patientId]?.familyId) }

    val payload = SyncPushRequestDto(
      device_id = auth.deviceId,
      families = families,
      patients = patients,
      visits = visits,
    )

    val targetUrl =
      if (auth.dataSourceMode == DataSourceMode.MOCK) "mock://sync-api" else auth.syncApiUrl

    var effectiveToken = auth.sessionToken
    val activeUser = auth.activeUser
    if (
      auth.dataSourceMode == DataSourceMode.API &&
        activeUser != null &&
        activeUser.isDemoUser &&
        (effectiveToken.isNullOrBlank() || effectiveToken.startsWith("offline-jwt-"))
    ) {
      val refreshed = transport.loginOnline(auth.syncApiUrl, activeUser.email, "DemoAsha#2026")
      if (refreshed.ok && !refreshed.accessToken.isNullOrBlank()) {
        effectiveToken = refreshed.accessToken
        repo.saveOnlineSession(activeUser, refreshed.accessToken)
      }
    }

    var response =
      transport.pushBatch(
        baseUrl = targetUrl,
        token = effectiveToken,
        payload = payload,
        simulateFailure = auth.simulateSyncFailure,
      )

    if (
      !response.success &&
        auth.dataSourceMode == DataSourceMode.API &&
        activeUser != null &&
        activeUser.isDemoUser &&
        (response.error?.code == "HTTP_401" || response.error?.code == "AUTHENTICATION_ERROR")
    ) {
      val refreshed = transport.loginOnline(auth.syncApiUrl, activeUser.email, "DemoAsha#2026")
      if (refreshed.ok && !refreshed.accessToken.isNullOrBlank()) {
        repo.saveOnlineSession(activeUser, refreshed.accessToken)
        response =
          transport.pushBatch(
            baseUrl = targetUrl,
            token = refreshed.accessToken,
            payload = payload,
            simulateFailure = auth.simulateSyncFailure,
          )
      }
    }

    if (!response.success || response.data == null) {
      val reason = response.error?.message ?: "Server did not acknowledge upload"
      for (item in pendingItems) {
        repo.markQueueItemFailed(item.recordId, reason)
      }
      return SyncRunOutcome(
        acceptedCount = 0,
        failedCount = pendingItems.size,
        skippedOffline = false,
        message = reason,
      )
    }

    val accepted = response.data.accepted_ids.toSet()
    val serverTime = response.data.server_time.ifBlank { Instant.now().toString() }
    if (accepted.isNotEmpty()) {
      repo.markQueueIdsSynced(accepted, serverTime)
    }
    for (failed in response.data.failed) {
      repo.markQueueItemFailed(failed.id, failed.reason)
    }

    return SyncRunOutcome(
      acceptedCount = accepted.size,
      failedCount = response.data.failed.size,
      skippedOffline = false,
      message =
        if (response.data.failed.isEmpty()) "Synced ${accepted.size} record(s) cleanly."
        else "Synced ${accepted.size}; ${response.data.failed.size} record(s) need retry.",
    )
  }

  private fun Household.toDto(): SyncFamilyPayload =
    SyncFamilyPayload(
      id = id,
      village_id = villageId,
      household_code = householdCode,
      head_name = headName,
      ward = "$houseNumber, $locality",
      phone = phone,
      created_by = createdBy,
      updated_at = updatedAt,
    )

  private fun Patient.toDto(): SyncPatientPayload =
    SyncPatientPayload(
      id = id,
      family_id = familyId,
      village_id = villageId,
      full_name = fullName,
      age_years = ageYears,
      age_months = ageMonths,
      gender = gender.code,
      is_pregnant = isPregnant,
      gestation_weeks = gestationWeeks,
      risk_level = riskLevel.apiName,
      referral_status = referralStatus.label,
      latest_reason = latestReason,
      created_at = createdAt,
      updated_at = updatedAt,
    )

  private fun HealthVisit.toDto(householdId: String? = null): SyncVisitPayload =
    SyncVisitPayload(
      id = id,
      patient_id = patientId,
      household_id = householdId,
      village_id = villageId,
      recorded_by = recordedBy,
      device_id = deviceId,
      bp_systolic = bpSystolic,
      bp_diastolic = bpDiastolic,
      blood_sugar_rbs = bloodSugarRbs,
      temperature_f = temperatureF,
      spo2 = spo2,
      hemoglobin = hemoglobin,
      respiratory_rate = respiratoryRate,
      watery_stools_24h = wateryStools24h,
      symptoms = symptoms,
      notes = notes,
      risk_level = riskLevel.apiName,
      risk_reasons = riskReasons,
      recorded_at = recordedAt,
    )
}
