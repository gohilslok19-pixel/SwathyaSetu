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
import kotlin.math.min
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

@Serializable
data class SyncFamilyPayload(
  val id: String,
  val village_id: String,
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
}

class DefaultSyncTransport : SyncTransport {
  private val json = Json {
    ignoreUnknownKeys = true
    encodeDefaults = true
  }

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
      val url = URL("$cleanBase/sync/push")
      val conn = (url.openConnection() as HttpURLConnection).apply {
        requestMethod = "POST"
        connectTimeout = 10_000
        readTimeout = 12_000
        doOutput = true
        setRequestProperty("Content-Type", "application/json")
        if (!token.isNullOrBlank()) {
          setRequestProperty("Authorization", "Bearer $token")
        }
      }

      try {
        val body = json.encodeToString(payload)
        OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { writer ->
          writer.write(body)
          writer.flush()
        }
        val code = conn.responseCode
        val stream = if (code in 200..299) conn.inputStream else conn.errorStream
        val raw =
          stream?.let { s ->
            BufferedReader(InputStreamReader(s, Charsets.UTF_8)).use { it.readText() }
          } ?: ""

        if (raw.isBlank()) {
          return@withContext SyncPushEnvelopeDto(
            success = false,
            error = SyncErrorDto("HTTP_$code", "Server returned empty HTTP $code response"),
          )
        }
        json.decodeFromString<SyncPushEnvelopeDto>(raw)
      } catch (e: Exception) {
        SyncPushEnvelopeDto(
          success = false,
          error = SyncErrorDto("NETWORK_ERROR", e.message ?: "Network unreachable"),
        )
      } finally {
        conn.disconnect()
      }
    }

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

    val families = repo.getPendingFamiliesByIds(familyIds).map { it.toDto() }
    val patients = repo.getPendingPatientsByIds(patientIds).map { it.toDto() }
    val visits = repo.getPendingVisitsByIds(visitIds).map { it.toDto() }

    val payload = SyncPushRequestDto(
      device_id = auth.deviceId,
      families = families,
      patients = patients,
      visits = visits,
    )

    val targetUrl =
      if (auth.dataSourceMode == DataSourceMode.MOCK) "mock://sync-api" else auth.syncApiUrl

    val response =
      transport.pushBatch(
        baseUrl = targetUrl,
        token = auth.sessionToken,
        payload = payload,
        simulateFailure = auth.simulateSyncFailure,
      )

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

  private fun HealthVisit.toDto(): SyncVisitPayload =
    SyncVisitPayload(
      id = id,
      patient_id = patientId,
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
