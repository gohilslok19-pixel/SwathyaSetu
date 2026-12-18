package com.swasthsetu.asha

import com.swasthsetu.asha.data.model.RiskLevel
import com.swasthsetu.asha.data.sync.SyncBatchPlanner
import com.swasthsetu.asha.domain.risk.ActivityContextInput
import com.swasthsetu.asha.domain.risk.AgeAwareRiskEngine
import com.swasthsetu.asha.domain.risk.AgeAwareVisitInput
import com.swasthsetu.asha.domain.risk.RiskEngine
import com.swasthsetu.asha.domain.risk.ScreeningAgeGroup
import com.swasthsetu.asha.domain.risk.ScreeningRiskTier
import com.swasthsetu.asha.domain.risk.VisitRiskInput
import com.swasthsetu.asha.security.LockoutState
import com.swasthsetu.asha.security.PinSecurityManager
import com.swasthsetu.asha.security.PinVerificationResult
import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class SwasthSetuCoreTest {

  private fun loadSharedRulesJson(): String {
    val candidates = listOf(
      File("src/main/assets/risk-rules.json"),
      File("app/src/main/assets/risk-rules.json"),
      File("../../shared/risk-rules.json"),
    )
    return candidates.first { it.exists() }.readText()
  }

  @Test
  fun riskEngine_evaluatesCriticalPregnantBpAndDangerSigns() {
    val engine = RiskEngine.fromJson(loadSharedRulesJson())
    assertEquals("1.0.0", engine.config.version)

    val result = engine.evaluate(
      VisitRiskInput(
        bpSystolic = 170,
        bpDiastolic = 112,
        temperatureF = 98.6,
        bloodSugarRbs = 118,
        spo2 = 97,
        symptomIds = listOf("reduced_fetal_movement"),
        isPregnant = true,
      ),
    )

    assertEquals(RiskLevel.CRITICAL, result.level)
    assertTrue(result.score >= 3.0)
    assertTrue(result.reasons.any { it.code == "bp_critical" && it.recordedValue.contains("170/112") })
    assertTrue(result.reasons.any { it.code == "symptom_reduced_fetal_movement" })
  }

  @Test
  fun riskEngine_evaluatesModerateWarningAndNormalCases() {
    val engine = RiskEngine.fromJson(loadSharedRulesJson())

    val moderate = engine.evaluate(
      VisitRiskInput(
        bpSystolic = 128,
        bpDiastolic = 82,
        temperatureF = 101.6,
        bloodSugarRbs = 110,
        spo2 = 97,
      ),
    )
    assertEquals(RiskLevel.WARNING, moderate.level)
    assertTrue(moderate.reasons.any { it.code == "temp_high" })

    val normal = engine.evaluate(
      VisitRiskInput(
        bpSystolic = 120,
        bpDiastolic = 78,
        temperatureF = 98.4,
        bloodSugarRbs = 105,
        spo2 = 98,
      ),
    )
    assertEquals(RiskLevel.NORMAL, normal.level)
    assertTrue(normal.reasons.isEmpty())
  }

  @Test
  fun pinSecurity_hashesSaltedAndEnforcesFiveAttemptLockout() {
    var fakeClockMs = 1_000_000L
    val manager = PinSecurityManager(nowEpochMs = { fakeClockMs })

    val stored = manager.hashPin("1234")
    assertNotEquals("1234", stored.hashBase64)
    assertTrue(stored.saltBase64.isNotBlank())

    var state = LockoutState()
    // 4 wrong attempts stay unlocked with countdown
    for (attempt in 1..4) {
      val res = manager.verifyPin("9999", stored, state)
      assertTrue(res is PinVerificationResult.Invalid)
      val invalid = res as PinVerificationResult.Invalid
      assertEquals(attempt, invalid.failedAttempts)
      state = invalid.nextState
    }

    // 5th wrong attempt triggers 15-minute lock
    val lockedRes = manager.verifyPin("9999", stored, state)
    assertTrue(lockedRes is PinVerificationResult.Locked)
    state = (lockedRes as PinVerificationResult.Locked).nextState

    // Valid PIN still blocked while lock active
    val blockedValid = manager.verifyPin("1234", stored, state)
    assertTrue(blockedValid is PinVerificationResult.Locked)

    // Advance past 15-minute lockout -> valid PIN succeeds
    fakeClockMs += PinSecurityManager.LOCKOUT_DURATION_MS + 1_000L
    val unlocked = manager.verifyPin("1234", stored, state)
    assertTrue(unlocked is PinVerificationResult.Success)
  }

  @Test
  fun pinSecurity_checksInactivityTimeout() {
    var fakeClockMs = 500_000L
    val manager = PinSecurityManager(nowEpochMs = { fakeClockMs })
    assertFalse(manager.shouldAutoLock(lastActiveEpochMs = 490_000L, inactivityTimeoutMs = 300_000L))
    fakeClockMs += 400_000L
    assertTrue(manager.shouldAutoLock(lastActiveEpochMs = 490_000L, inactivityTimeoutMs = 300_000L))
  }

  @Test
  fun syncBatchPlanner_boundsBatchesAndComputesBackoff() {
    val chunks = SyncBatchPlanner.chunkBounded((1..125).toList())
    assertEquals(3, chunks.size)
    assertEquals(50, chunks[0].size)
    assertEquals(50, chunks[1].size)
    assertEquals(25, chunks[2].size)

    assertEquals(2_000L, SyncBatchPlanner.computeBackoffMs(1))
    assertEquals(4_000L, SyncBatchPlanner.computeBackoffMs(2))
    assertEquals(60_000L, SyncBatchPlanner.computeBackoffMs(10))
  }

  private fun loadAgeScreeningRulesJson(): String {
    val candidates = listOf(
      File("src/main/assets/age-screening-rules.v1.json"),
      File("app/src/main/assets/age-screening-rules.v1.json"),
      File("../../shared/age-screening-rules.v1.json"),
    )
    return candidates.first { it.exists() }.readText()
  }

  @Test
  fun ageAwareRiskEngine_enforcesGovernanceAgeGroupsActivityAndEmergencyOverrides() {
    val engine = AgeAwareRiskEngine.fromJson(loadAgeScreeningRulesJson())

    // Draft rule bundle cannot run in production clinical mode
    var threw = false
    try {
      engine.evaluate(
        AgeAwareVisitInput(dateOfBirth = "2026-12-15", referenceDateIso = "2026-12-17", temperatureC = 38.2),
        productionClinicalMode = true,
      )
    } catch (_: IllegalArgumentException) {
      threw = true
    }
    assertTrue(threw)

    // Newborn fever -> RED; Young infant poor feeding -> RED
    val nb = engine.evaluate(
      AgeAwareVisitInput(dateOfBirth = "2026-12-15", referenceDateIso = "2026-12-17", temperatureC = 38.4),
    )
    assertEquals(ScreeningAgeGroup.NEWBORN, nb.ageProfile.ageGroup)
    assertEquals(ScreeningRiskTier.RED, nb.riskLevel)

    val yi = engine.evaluate(
      AgeAwareVisitInput(dateOfBirth = "2026-11-20", referenceDateIso = "2026-12-17", symptomIds = listOf("poor_feeding")),
    )
    assertEquals(ScreeningAgeGroup.YOUNG_INFANT, yi.ageProfile.ageGroup)
    assertEquals(ScreeningRiskTier.RED, yi.riskLevel)

    // Child 7y BP does not use adult cut-offs
    val child = engine.evaluate(
      AgeAwareVisitInput(dateOfBirth = "2019-06-01", referenceDateIso = "2026-12-17", bpSystolic = 142, bpDiastolic = 92),
    )
    assertEquals(ScreeningAgeGroup.CHILD, child.ageProfile.ageGroup)
    assertTrue(child.requiresClinicianInterpretation)
    assertFalse(child.ruleIds.contains("ADULT_BP_STAGE_1_SCREEN"))

    // Heat exposure with confusion -> RED; stale offline rule warning preserved
    val freshness = engine.checkRuleFreshness("v2.0.0", "new-sha")
    val heat = engine.evaluate(
      AgeAwareVisitInput(
        dateOfBirth = "1985-01-01",
        referenceDateIso = "2026-12-17",
        activityContext = ActivityContextInput(
          recentActivity = "FARM_WORK",
          recentHeatExposure = "EXTREME",
          restingBeforeMeasurement = false,
          symptomsDuringActivity = listOf("CONFUSION_OR_COLLAPSE"),
        ),
      ),
      freshness = freshness,
    )
    assertEquals(ScreeningRiskTier.RED, heat.riskLevel)
    assertEquals(true, heat.staleRuleWarning?.isStale)
  }

  @Test
  fun patientModel_supportsOptionalLocalPhotoPath() {
    val withPhoto = com.swasthsetu.asha.data.model.Patient(
      id = "p-1",
      familyId = "f-1",
      villageId = "v-1",
      villageName = "Rampur",
      houseNumber = "House #1",
      fullName = "Sunita Devi",
      ageYears = 28,
      ageMonths = null,
      gender = com.swasthsetu.asha.data.model.Gender.F,
      categories = listOf(com.swasthsetu.asha.data.model.PatientCategory.PREGNANT),
      isPregnant = true,
      gestationWeeks = 24,
      riskLevel = RiskLevel.NORMAL,
      referralStatus = com.swasthsetu.asha.data.model.ReferralStatus.NEW,
      latestReason = null,
      ashaName = "Meena Kumari",
      lastVisitAt = null,
      nextFollowUpAt = null,
      followUpNote = null,
      createdAt = "2026-12-16T00:00:00Z",
      updatedAt = "2026-12-16T00:00:00Z",
      syncStatus = com.swasthsetu.asha.data.model.SyncStatus.LOCAL_ONLY,
      photoPath = "/data/user/0/com.swasthsetu.asha/files/patient_photos/sample.jpg",
    )
    assertEquals("/data/user/0/com.swasthsetu.asha/files/patient_photos/sample.jpg", withPhoto.photoPath)
    val withoutPhoto = withPhoto.copy(photoPath = null)
    assertEquals(null, withoutPhoto.photoPath)
  }
}
