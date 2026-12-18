package com.swasthsetu.asha.domain.risk

import com.swasthsetu.asha.data.model.RiskLevel
import java.security.MessageDigest
import java.time.Instant
import java.time.LocalDate
import java.time.Period
import java.time.ZoneOffset
import java.time.temporal.ChronoUnit
import kotlin.math.roundToInt
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement

@Serializable
enum class ScreeningRiskTier {
  GREEN,
  AMBER,
  ORANGE,
  RED;

  fun toLegacyRiskLevel(): RiskLevel =
    when (this) {
      GREEN -> RiskLevel.NORMAL
      AMBER, ORANGE -> RiskLevel.WARNING
      RED -> RiskLevel.CRITICAL
    }

  fun displayLabel(): String =
    when (this) {
      GREEN -> "GREEN — ROUTINE"
      AMBER -> "AMBER — RECHECK / MONITOR"
      ORANGE -> "ORANGE — PROMPT CLINICAL REVIEW"
      RED -> "RED — URGENT / EMERGENCY"
    }
}

@Serializable
enum class ScreeningAgeGroup(val displayName: String, val rangeLabel: String) {
  NEWBORN("Newborn", "0–6 days"),
  YOUNG_INFANT("Young infant", "7–59 days"),
  INFANT("Infant", "2–11 months"),
  TODDLER_PRESCHOOL("Toddler / preschool", "1–4 years"),
  CHILD("Child", "5–9 years"),
  ADOLESCENT("Adolescent", "10–17 years"),
  ADULT_YOUNG("Adult (18–39)", "18–39 years"),
  ADULT_MIDDLE("Adult (40–64)", "40–64 years"),
  OLDER_ADULT("Older adult", "65+ years"),
}

@Serializable
data class ResolvedAgeProfile(
  val exactDays: Int,
  val completedMonths: Int,
  val completedYears: Int,
  val ageGroup: ScreeningAgeGroup,
  val isEstimated: Boolean,
  val uncertaintyWarning: String? = null,
)

@Serializable
data class ActivityContextInput(
  @SerialName("recent_activity") val recentActivity: String = "RESTING",
  @SerialName("recent_heat_exposure") val recentHeatExposure: String = "NONE",
  @SerialName("minutes_since_activity") val minutesSinceActivity: Int? = null,
  @SerialName("resting_before_measurement") val restingBeforeMeasurement: Boolean = true,
  @SerialName("symptoms_during_activity") val symptomsDuringActivity: List<String> = emptyList(),
  @SerialName("measurement_quality") val measurementQuality: String = "GOOD",
  @SerialName("repeat_measurement_available") val repeatMeasurementAvailable: Boolean = false,
  @SerialName("repeat_measurement_time") val repeatMeasurementTime: String? = null,
)

@Serializable
data class AgeRuleCondition(
  val parameter: String,
  val operator: String,
  val threshold: JsonElement? = null,
  val unit: String? = null,
)

@Serializable
data class AgeScreeningRule(
  @SerialName("rule_id") val ruleId: String,
  @SerialName("rule_name") val ruleName: String,
  val parameter: String,
  @SerialName("age_group") val ageGroup: String,
  @SerialName("age_groups") val ageGroups: List<String> = emptyList(),
  @SerialName("age_min") val ageMin: Int? = null,
  @SerialName("age_max") val ageMax: Int? = null,
  @SerialName("age_unit") val ageUnit: String? = "YEARS",
  @SerialName("pregnancy_applicability") val pregnancyApplicability: String = "ALL",
  val operator: String,
  val threshold: JsonElement? = null,
  val unit: String? = null,
  val conditions: List<AgeRuleCondition> = emptyList(),
  val severity: String,
  @SerialName("risk_level") val riskLevel: String,
  val reason: String,
  val action: String,
  @SerialName("source_name") val sourceName: String = "",
  @SerialName("rule_version") val ruleVersion: String = "",
  val status: String = "DRAFT",
  @SerialName("threshold_review_status") val thresholdReviewStatus: String = "REFERENCE_ONLY",
)

@Serializable
data class AgeScreeningRuleSetBundle(
  val ruleSetId: String,
  val ruleVersion: String,
  val name: String,
  val status: String,
  val thresholdReviewStatus: String,
  val clinicalReviewer: String? = null,
  val approvalDate: String? = null,
  val effectiveFrom: String? = null,
  val effectiveUntil: String? = null,
  val checksumSha256: String = "",
  val rules: List<AgeScreeningRule>,
)

@Serializable
data class AgeAwareVisitInput(
  val dateOfBirth: String? = null,
  val approxAgeDays: Int? = null,
  val approxAgeMonths: Int? = null,
  val approxAgeYears: Int? = null,
  val referenceDateIso: String? = null,
  val sex: String = "FEMALE",
  val pregnancyStatus: String = "NONE",
  val bpSystolic: Int? = null,
  val bpDiastolic: Int? = null,
  val repeatBpSystolic: Int? = null,
  val repeatBpDiastolic: Int? = null,
  val temperatureC: Double? = null,
  val temperatureF: Double? = null,
  val bloodSugarMgDl: Int? = null,
  val glucoseFastingStatus: String = "UNKNOWN",
  val spo2: Int? = null,
  val respiratoryRate: Int? = null,
  val respiratoryCountedFullMinute: Boolean = true,
  val respiratoryChildState: String = "CALM",
  val heightCm: Double? = null,
  val symptomIds: List<String> = emptyList(),
  val activityContext: ActivityContextInput = ActivityContextInput(),
)

@Serializable
data class AgeAwareRuleReason(
  val ruleId: String,
  val ruleName: String,
  val riskLevel: ScreeningRiskTier,
  val recordedValueText: String,
  val reasonText: String,
  val actionText: String,
  val thresholdReviewStatus: String,
)

@Serializable
data class OfflineFreshnessResult(
  val isStale: Boolean,
  val deviceRuleVersion: String,
  val serverLatestVersion: String?,
  val warningMessage: String?,
)

@Serializable
data class AgeAwareEvaluationResult(
  val riskLevel: ScreeningRiskTier,
  val legacyRiskLevel: RiskLevel,
  val riskLabel: String,
  val ageProfile: ResolvedAgeProfile,
  val primaryReason: String,
  val requiredNextAction: String,
  val reasons: List<AgeAwareRuleReason>,
  val ruleIds: List<String>,
  val ruleVersion: String,
  val ruleChecksumSha256: String,
  val requiresHumanReview: Boolean,
  val requiresClinicianInterpretation: Boolean,
  val staleRuleWarning: OfflineFreshnessResult? = null,
  val evaluatedAtUtc: String,
  val diagnosisDisclaimer: String,
) {
  fun toLegacyEvaluationOutput(): RiskEvaluationOutput {
    val mappedReasons =
      reasons.map {
        TriggeredRiskReason(
          code = it.ruleId,
          label = it.ruleName,
          recordedValue = it.recordedValueText,
          thresholdRule = it.reasonText,
          level = it.riskLevel.toLegacyRiskLevel(),
        )
      }
    return RiskEvaluationOutput(
      level = legacyRiskLevel,
      score =
        when (riskLevel) {
          ScreeningRiskTier.RED -> 3.0
          ScreeningRiskTier.ORANGE -> 2.0
          ScreeningRiskTier.AMBER -> 1.0
          ScreeningRiskTier.GREEN -> 0.0
        },
      ruleVersion = ruleVersion,
      reasons = mappedReasons,
      primaryMeasurementSummary = reasons.firstOrNull()?.recordedValueText ?: riskLabel,
    )
  }
}

/**
 * Offline Kotlin screening evaluator aligned with `@swasthsetu/rule-engine`.
 * Never calculates point scores or mathematical activity adjustments,
 * enforces clinical approval before live activation, and supports stale-rule warnings.
 */
class AgeAwareRiskEngine(val bundle: AgeScreeningRuleSetBundle) {

  fun computeChecksumHex(): String {
    val digest = MessageDigest.getInstance("SHA-256")
    val canonical = "${bundle.ruleSetId}|${bundle.ruleVersion}|${bundle.rules.size}|" +
      bundle.rules.joinToString(";") { "${it.ruleId}:${it.operator}:${it.riskLevel}" }
    return digest.digest(canonical.toByteArray(Charsets.UTF_8)).joinToString("") { "%02x".format(it) }
  }

  fun checkRuleFreshness(serverLatestVersion: String?, serverLatestChecksum: String?): OfflineFreshnessResult {
    if (serverLatestVersion.isNullOrBlank() || serverLatestChecksum.isNullOrBlank()) {
      return OfflineFreshnessResult(
        isStale = true,
        deviceRuleVersion = bundle.ruleVersion,
        serverLatestVersion = null,
        warningMessage = "Rule update status unconfirmed offline; using local bundle ${bundle.ruleVersion}.",
      )
    }
    val mismatch =
      bundle.ruleVersion != serverLatestVersion ||
        (bundle.checksumSha256.isNotBlank() && bundle.checksumSha256 != serverLatestChecksum)
    return OfflineFreshnessResult(
      isStale = mismatch,
      deviceRuleVersion = bundle.ruleVersion,
      serverLatestVersion = serverLatestVersion,
      warningMessage =
        if (mismatch) {
          "Device rule bundle (${bundle.ruleVersion}) is stale compared to server ($serverLatestVersion)."
        } else {
          null
        },
    )
  }

  fun evaluate(
    input: AgeAwareVisitInput,
    productionClinicalMode: Boolean = false,
    freshness: OfflineFreshnessResult? = null,
  ): AgeAwareEvaluationResult {
    if (productionClinicalMode) {
      val allowedStatus = bundle.status == "ACTIVE" || bundle.status == "APPROVED"
      val allowedReview =
        bundle.thresholdReviewStatus == "ACTIVE" || bundle.thresholdReviewStatus == "APPROVED"
      require(allowedStatus && allowedReview && !bundle.clinicalReviewer.isNullOrBlank()) {
        "Unapproved or REFERENCE_ONLY rule bundle (${bundle.ruleVersion}) cannot run in production clinical mode."
      }
    }

    val ageProfile = resolveAgeGroup(
      dateOfBirth = input.dateOfBirth,
      approxAgeDays = input.approxAgeDays,
      approxAgeMonths = input.approxAgeMonths,
      approxAgeYears = input.approxAgeYears,
      referenceDateIso = input.referenceDateIso,
    )

    val tempC = input.temperatureC ?: input.temperatureF?.let { (((it - 32.0) * 5.0) / 9.0 * 100.0).roundToInt() / 100.0 }
    val symSet =
      (input.symptomIds.map { it.trim().lowercase() } +
        input.activityContext.symptomsDuringActivity.map { it.trim().lowercase() }).toSet()

    val reasons = mutableListOf<AgeAwareRuleReason>()
    var requiresClinicianInterpretation = false

    // 1. Emergency symptom overrides (single danger sign -> RED immediately)
    val emergencyCodes = setOf(
      "convulsions",
      "seizures",
      "severe_breathing_difficulty",
      "breathing_difficulty",
      "cyanosis",
      "altered_consciousness",
      "unconscious",
      "chest_pain",
      "severe_chest_pain",
      "fainting",
      "confusion_or_collapse",
      "severe_chest_indrawing",
    )
    val matchedEmergency = symSet.filter { it in emergencyCodes }
    if (matchedEmergency.isNotEmpty()) {
      reasons += AgeAwareRuleReason(
        ruleId = "EMERGENCY_DANGER_SIGN_OVERRIDE",
        ruleName = "Emergency symptom override",
        riskLevel = ScreeningRiskTier.RED,
        recordedValueText = matchedEmergency.joinToString(", "),
        reasonText = "Emergency danger sign reported; a single danger sign overrides reassuring vital signs.",
        actionText = "Initiate urgent PHC referral immediately without delaying for repeat readings.",
        thresholdReviewStatus = bundle.thresholdReviewStatus,
      )
    }

    // 2. Maternal pregnancy/postpartum danger signs & elevated BP escalation
    val isMaternal =
      input.pregnancyStatus.equals("PREGNANT", ignoreCase = true) ||
        input.pregnancyStatus.equals("POSTPARTUM", ignoreCase = true)
    if (isMaternal) {
      val maternalDanger = setOf(
        "vaginal_bleeding",
        "bleeding",
        "convulsions",
        "severe_headache",
        "blurred_vision",
        "reduced_fetal_movement",
        "absent_fetal_movement",
        "severe_breathlessness",
      )
      val matchedMaternal = symSet.filter { it in maternalDanger }
      if (matchedMaternal.isNotEmpty()) {
        reasons += AgeAwareRuleReason(
          ruleId = "MATERNAL_DANGER_SIGNS",
          ruleName = "Maternal / postpartum danger sign",
          riskLevel = ScreeningRiskTier.RED,
          recordedValueText = matchedMaternal.joinToString(", "),
          reasonText = "Maternal danger sign detected; urgent obstetric referral pathway triggered.",
          actionText = "Initiate urgent maternal referral to PHC/FRU immediately.",
          thresholdReviewStatus = bundle.thresholdReviewStatus,
        )
      }
      val effSys = input.repeatBpSystolic ?: input.bpSystolic
      val effDia = input.repeatBpDiastolic ?: input.bpDiastolic
      if ((effSys != null && effSys >= 140) || (effDia != null && effDia >= 90)) {
        reasons += AgeAwareRuleReason(
          ruleId = "MATERNAL_ELEVATED_BP_ESCALATION",
          ruleName = "Elevated BP during pregnancy/postpartum",
          riskLevel = ScreeningRiskTier.ORANGE,
          recordedValueText = "${effSys ?: "--"}/${effDia ?: "--"} mmHg",
          reasonText = "Elevated blood pressure during pregnancy or postpartum requires priority obstetric review.",
          actionText = "Contact PHC medical officer promptly and check for maternal danger signs.",
          thresholdReviewStatus = bundle.thresholdReviewStatus,
        )
      }
    }

    // 3. Age-stratified Newborn & Young Infant IMNCI checks (0–6d and 7–59d)
    if (ageProfile.ageGroup == ScreeningAgeGroup.NEWBORN || ageProfile.ageGroup == ScreeningAgeGroup.YOUNG_INFANT) {
      if (tempC != null && tempC >= 38.0) {
        reasons += AgeAwareRuleReason(
          ruleId = if (ageProfile.ageGroup == ScreeningAgeGroup.NEWBORN) "NB_TEMP_HIGH" else "YI_TEMP_HIGH",
          ruleName = "Newborn/young-infant fever danger sign",
          riskLevel = ScreeningRiskTier.RED,
          recordedValueText = "$tempC degC",
          reasonText = "Temperature >= 38.0°C in newborn/young infant is an urgent IMNCI danger sign.",
          actionText = "Initiate urgent young-infant referral immediately.",
          thresholdReviewStatus = bundle.thresholdReviewStatus,
        )
      }
      if (tempC != null && tempC < 35.5) {
        reasons += AgeAwareRuleReason(
          ruleId = if (ageProfile.ageGroup == ScreeningAgeGroup.NEWBORN) "NB_TEMP_LOW" else "YI_TEMP_LOW",
          ruleName = "Newborn/young-infant hypothermia danger sign",
          riskLevel = ScreeningRiskTier.RED,
          recordedValueText = "$tempC degC",
          reasonText = "Temperature < 35.5°C in newborn/young infant is an urgent hypothermia danger sign.",
          actionText = "Initiate urgent referral and keep infant warm per approved protocol.",
          thresholdReviewStatus = bundle.thresholdReviewStatus,
        )
      }
      if (ageProfile.ageGroup == ScreeningAgeGroup.NEWBORN && (input.respiratoryRate ?: 0) >= 60) {
        reasons += AgeAwareRuleReason(
          ruleId = "NB_RR_FAST",
          ruleName = "Newborn fast breathing (>= 60/min)",
          riskLevel = ScreeningRiskTier.RED,
          recordedValueText = "${input.respiratoryRate} breaths/min",
          reasonText = "Newborn respiratory rate >= 60 breaths/min requires urgent newborn pathway.",
          actionText = "Initiate urgent newborn referral immediately.",
          thresholdReviewStatus = bundle.thresholdReviewStatus,
        )
      }
      val yiSigns = setOf("poor_feeding", "unable_to_feed", "reduced_movement", "no_movement", "movement_only_when_stimulated")
      val matchedYi = symSet.filter { it in yiSigns }
      if (matchedYi.isNotEmpty()) {
        reasons += AgeAwareRuleReason(
          ruleId = "NB_YI_DANGER_SIGNS",
          ruleName = "Young-infant IMNCI danger sign",
          riskLevel = ScreeningRiskTier.RED,
          recordedValueText = matchedYi.joinToString(", "),
          reasonText = "Newborn/young infant serious infection danger sign reported (${matchedYi.joinToString(", ")}).",
          actionText = "Initiate urgent referral immediately under IMNCI young-infant protocol.",
          thresholdReviewStatus = bundle.thresholdReviewStatus,
        )
      }
    }

    // 4. Infant (2–11m) >= 50 RR vs Toddler (1–4y) >= 40 RR
    if (ageProfile.ageGroup == ScreeningAgeGroup.INFANT && (input.respiratoryRate ?: 0) >= 50) {
      reasons += AgeAwareRuleReason(
        ruleId = "INFANT_RR_FAST",
        ruleName = "Infant fast breathing (>= 50/min)",
        riskLevel = ScreeningRiskTier.ORANGE,
        recordedValueText = "${input.respiratoryRate} breaths/min",
        reasonText = "Respiratory rate >= 50/min in 2–11 month infant meets IMNCI fast breathing reference.",
        actionText = "Contact PHC medical officer promptly.",
        thresholdReviewStatus = bundle.thresholdReviewStatus,
      )
    } else if (ageProfile.ageGroup == ScreeningAgeGroup.TODDLER_PRESCHOOL && (input.respiratoryRate ?: 0) >= 40) {
      reasons += AgeAwareRuleReason(
        ruleId = "TODDLER_RR_FAST",
        ruleName = "Toddler fast breathing (>= 40/min)",
        riskLevel = ScreeningRiskTier.ORANGE,
        recordedValueText = "${input.respiratoryRate} breaths/min",
        reasonText = "Respiratory rate >= 40/min in 1–4 year child meets IMNCI fast breathing reference.",
        actionText = "Contact PHC medical officer promptly.",
        thresholdReviewStatus = bundle.thresholdReviewStatus,
      )
    }

    // 5. SpO2 checks (< 90 RED, 90–93 ORANGE)
    input.spo2?.let { spo2 ->
      when {
        spo2 < 90 -> reasons += AgeAwareRuleReason(
          ruleId = "SPO2_URGENT",
          ruleName = "Severe low SpO2 (< 90%)",
          riskLevel = ScreeningRiskTier.RED,
          recordedValueText = "$spo2%",
          reasonText = "SpO2 < 90% is an urgent concern under the approved clinical pathway.",
          actionText = "Initiate urgent referral immediately without delaying for repeat readings.",
          thresholdReviewStatus = bundle.thresholdReviewStatus,
        )
        spo2 in 90..93 -> reasons += AgeAwareRuleReason(
          ruleId = "SPO2_RECHECK",
          ruleName = "Borderline SpO2 (90–93%)",
          riskLevel = ScreeningRiskTier.ORANGE,
          recordedValueText = "$spo2%",
          reasonText = "SpO2 90–93% requires signal quality recheck and prompt clinical review.",
          actionText = "Recheck signal quality and contact PHC medical officer promptly.",
          thresholdReviewStatus = bundle.thresholdReviewStatus,
        )
      }
    }

    // 6. Child/Adolescent BP safety guard vs Adult BP
    if ((ageProfile.ageGroup == ScreeningAgeGroup.CHILD || ageProfile.ageGroup == ScreeningAgeGroup.ADOLESCENT) &&
      (input.bpSystolic != null || input.bpDiastolic != null)
    ) {
      requiresClinicianInterpretation = true
      reasons += AgeAwareRuleReason(
        ruleId = "PAEDIATRIC_BP_NEEDS_INTERPRETATION",
        ruleName = "Paediatric BP clinician interpretation required",
        riskLevel = ScreeningRiskTier.AMBER,
        recordedValueText = "${input.bpSystolic ?: "--"}/${input.bpDiastolic ?: "--"} mmHg",
        reasonText = "Paediatric BP requires clinician interpretation using age, sex, and height percentile tables.",
        actionText = "Do not apply adult cut-offs; forward reading to PHC doctor with height/age.",
        thresholdReviewStatus = "NEEDS_CLINICAL_REVIEW",
      )
    } else if (ageProfile.completedYears >= 18) {
      val effSys = input.repeatBpSystolic ?: input.bpSystolic
      val effDia = input.repeatBpDiastolic ?: input.bpDiastolic
      if ((effSys != null && effSys >= 180) || (effDia != null && effDia >= 110)) {
        reasons += AgeAwareRuleReason(
          ruleId = "ADULT_BP_CRITICAL_180_110",
          ruleName = "Very high adult BP (>= 180/110)",
          riskLevel = ScreeningRiskTier.RED,
          recordedValueText = "${effSys ?: "--"}/${effDia ?: "--"} mmHg",
          reasonText = "Systolic >= 180 OR diastolic >= 110 mmHg requires immediate clinical evaluation.",
          actionText = "Initiate urgent PHC referral immediately.",
          thresholdReviewStatus = bundle.thresholdReviewStatus,
        )
      } else if ((effSys != null && effSys >= 160) || (effDia != null && effDia >= 100)) {
        reasons += AgeAwareRuleReason(
          ruleId = "ADULT_BP_PRIORITY_160_100",
          ruleName = "Priority elevated BP (>= 160/100)",
          riskLevel = ScreeningRiskTier.ORANGE,
          recordedValueText = "${effSys ?: "--"}/${effDia ?: "--"} mmHg",
          reasonText = "Systolic >= 160 OR diastolic >= 100 mmHg requires higher-priority clinical review.",
          actionText = "Contact PHC medical officer promptly.",
          thresholdReviewStatus = bundle.thresholdReviewStatus,
        )
      } else if ((effSys != null && effSys >= 140) || (effDia != null && effDia >= 90)) {
        reasons += AgeAwareRuleReason(
          ruleId = "ADULT_BP_STAGE_1_SCREEN",
          ruleName = "Elevated adult BP screening (>= 140/90)",
          riskLevel = ScreeningRiskTier.AMBER,
          recordedValueText = "${effSys ?: "--"}/${effDia ?: "--"} mmHg",
          reasonText = "Systolic >= 140 OR diastolic >= 90 mmHg is an elevated screening reading (not a single-visit diagnosis).",
          actionText = "Ensure 5 minutes seated rest, repeat measurement, and schedule clinical follow-up.",
          thresholdReviewStatus = bundle.thresholdReviewStatus,
        )
      }

      if (effSys != null && effSys < 90 &&
        (symSet.contains("fainting") || symSet.contains("dizziness") || symSet.contains("weakness"))
      ) {
        reasons += AgeAwareRuleReason(
          ruleId = "COMBO_HYPOTENSION_WITH_PERFUSION_SYMPTOMS",
          ruleName = "Low systolic BP (< 90 mmHg) with fainting/weakness",
          riskLevel = ScreeningRiskTier.RED,
          recordedValueText = "$effSys mmHg",
          reasonText = "Systolic < 90 mmHg with fainting, dizziness, or weakness indicates urgent clinical concern.",
          actionText = "Initiate urgent PHC referral immediately.",
          thresholdReviewStatus = bundle.thresholdReviewStatus,
        )
      }

      // Unrested post-activity BP warning (preserving original reading)
      val recentExertion =
        input.activityContext.recentActivity != "RESTING" && !input.activityContext.restingBeforeMeasurement
      val initialHigh = (input.bpSystolic != null && input.bpSystolic >= 140) ||
        (input.bpDiastolic != null && input.bpDiastolic >= 90)
      if (recentExertion && initialHigh && input.repeatBpSystolic == null && input.repeatBpDiastolic == null) {
        reasons += AgeAwareRuleReason(
          ruleId = "ACTIVITY_BP_UNRESTED_RECHECK",
          ruleName = "Unrested post-activity elevated BP",
          riskLevel = ScreeningRiskTier.AMBER,
          recordedValueText = "${input.bpSystolic ?: "--"}/${input.bpDiastolic ?: "--"} mmHg (${input.activityContext.recentActivity})",
          reasonText = "Elevated BP recorded shortly after physical work without 5+ minutes seated rest.",
          actionText = "Seat patient in shade for 5+ minutes and record repeat BP without subtracting values.",
          thresholdReviewStatus = bundle.thresholdReviewStatus,
        )
      }
    }

    // 7. General fever (>= 38.0 degC) preserved even outdoors
    if (tempC != null && tempC >= 38.0 &&
      ageProfile.ageGroup != ScreeningAgeGroup.NEWBORN &&
      ageProfile.ageGroup != ScreeningAgeGroup.YOUNG_INFANT
    ) {
      reasons += AgeAwareRuleReason(
        ruleId = "GENERAL_FEVER_38C",
        ruleName = "General fever screening (>= 38.0 degC)",
        riskLevel = ScreeningRiskTier.AMBER,
        recordedValueText = "$tempC degC",
        reasonText = "Temperature >= 38.0°C meets general fever screening reference (never adjusted for outdoor work).",
        actionText = "Assess fever duration and danger signs per PHC fever workflow.",
        thresholdReviewStatus = bundle.thresholdReviewStatus,
      )
    }

    // 8. Heat confusion / exhaustion
    if ("confusion_or_collapse" in symSet &&
      (input.activityContext.recentHeatExposure != "NONE" || input.activityContext.recentActivity != "RESTING")
    ) {
      reasons += AgeAwareRuleReason(
        ruleId = "HEAT_ILLNESS_SEVERE_CONFUSION_COLLAPSE",
        ruleName = "Suspected severe heat illness (confusion/collapse)",
        riskLevel = ScreeningRiskTier.RED,
        recordedValueText = "Heat: ${input.activityContext.recentHeatExposure}, Activity: ${input.activityContext.recentActivity}",
        reasonText = "Confusion or collapse during heat/exertion triggers urgent heat-illness emergency pathway.",
        actionText = "Initiate urgent cooling support and immediate PHC/hospital referral.",
        thresholdReviewStatus = bundle.thresholdReviewStatus,
      )
    }

    // 9. Blood glucose unknown fasting check
    input.bloodSugarMgDl?.let { sugar ->
      if (input.glucoseFastingStatus.equals("UNKNOWN", ignoreCase = true)) {
        reasons += AgeAwareRuleReason(
          ruleId = "GLUCOSE_UNKNOWN_FASTING_STATUS",
          ruleName = "Glucose with unknown fasting status",
          riskLevel = if (sugar >= 200) ScreeningRiskTier.ORANGE else ScreeningRiskTier.AMBER,
          recordedValueText = "$sugar mg/dL (fasting: UNKNOWN)",
          reasonText = "Blood glucose recorded without fasting/meal-timing context; ICMR criteria require fasting vs random confirmation.",
          actionText = "Record time since last meal and arrange confirmatory testing.",
          thresholdReviewStatus = bundle.thresholdReviewStatus,
        )
      } else if (input.glucoseFastingStatus.equals("FASTING", ignoreCase = true) && sugar >= 126) {
        reasons += AgeAwareRuleReason(
          ruleId = "ICMR_FASTING_GLUCOSE_SCREEN",
          ruleName = "ICMR fasting glucose >= 126 mg/dL",
          riskLevel = ScreeningRiskTier.ORANGE,
          recordedValueText = "$sugar mg/dL (FASTING)",
          reasonText = "Fasting glucose >= 126 mg/dL meets ICMR confirmatory testing criterion (single reading is not diagnostic).",
          actionText = "Refer to PHC for confirmatory plasma glucose testing.",
          thresholdReviewStatus = bundle.thresholdReviewStatus,
        )
      }
    }

    // 10. Measurement quality check
    if (input.activityContext.measurementQuality != "GOOD") {
      reasons += AgeAwareRuleReason(
        ruleId = "MEASUREMENT_QUALITY_SUBOPTIMAL",
        ruleName = "Measurement quality flag",
        riskLevel = ScreeningRiskTier.AMBER,
        recordedValueText = input.activityContext.measurementQuality,
        reasonText = "Measurement quality marked ${input.activityContext.measurementQuality}; recheck with proper technique.",
        actionText = "Repeat measurement calmly without delaying any urgent danger-sign referral.",
        thresholdReviewStatus = bundle.thresholdReviewStatus,
      )
    }

    val highest =
      reasons.maxByOrNull { it.riskLevel.ordinal }?.riskLevel ?: ScreeningRiskTier.GREEN
    val sortedReasons = reasons.sortedByDescending { it.riskLevel.ordinal }

    return AgeAwareEvaluationResult(
      riskLevel = highest,
      legacyRiskLevel = highest.toLegacyRiskLevel(),
      riskLabel = highest.displayLabel(),
      ageProfile = ageProfile,
      primaryReason =
        sortedReasons.firstOrNull()?.reasonText
          ?: "No configured warning or emergency danger sign found.",
      requiredNextAction =
        sortedReasons.firstOrNull()?.actionText
          ?: "Continue routine screening and scheduled follow-up.",
      reasons = sortedReasons,
      ruleIds = sortedReasons.map { it.ruleId }.distinct(),
      ruleVersion = bundle.ruleVersion,
      ruleChecksumSha256 = bundle.checksumSha256.ifBlank { computeChecksumHex() },
      requiresHumanReview =
        highest == ScreeningRiskTier.ORANGE ||
          highest == ScreeningRiskTier.RED ||
          requiresClinicianInterpretation,
      requiresClinicianInterpretation = requiresClinicianInterpretation,
      staleRuleWarning = freshness,
      evaluatedAtUtc = Instant.now().toString(),
      diagnosisDisclaimer =
        "Screening support result only; not a clinical diagnosis or prescription. Decisions remain with qualified medical professionals.",
    )
  }

  companion object {
    private val json = Json { ignoreUnknownKeys = true }

    fun fromJson(rawJson: String): AgeAwareRiskEngine {
      val bundle = json.decodeFromString<AgeScreeningRuleSetBundle>(rawJson)
      return AgeAwareRiskEngine(bundle)
    }

    fun resolveAgeGroup(
      dateOfBirth: String? = null,
      approxAgeDays: Int? = null,
      approxAgeMonths: Int? = null,
      approxAgeYears: Int? = null,
      referenceDateIso: String? = null,
    ): ResolvedAgeProfile {
      val refDate =
        if (!referenceDateIso.isNullOrBlank()) LocalDate.parse(referenceDateIso.substring(0, 10))
        else LocalDate.now(ZoneOffset.UTC)

      val exactDays: Int
      val completedMonths: Int
      val completedYears: Int
      val isEstimated: Boolean
      var warning: String? = null

      if (!dateOfBirth.isNullOrBlank()) {
        val dob = LocalDate.parse(dateOfBirth.trim())
        require(!dob.isAfter(refDate)) { "dateOfBirth cannot be in the future." }
        exactDays = ChronoUnit.DAYS.between(dob, refDate).toInt()
        val period = Period.between(dob, refDate)
        completedYears = period.years
        completedMonths = period.years * 12 + period.months
        isEstimated = false
      } else if (approxAgeDays != null) {
        exactDays = approxAgeDays
        completedMonths = approxAgeDays / 30
        completedYears = approxAgeDays / 365
        isEstimated = true
        warning = "Estimated age in days; confirm DOB for newborn/young-infant precision."
      } else if (approxAgeMonths != null) {
        exactDays = approxAgeMonths * 30
        completedMonths = approxAgeMonths
        completedYears = approxAgeMonths / 12
        isEstimated = true
        warning = "Estimated age in months; confirm exact DOB near 2-month boundary."
      } else {
        val years = approxAgeYears ?: 0
        exactDays = if (years == 0) 180 else years * 365
        completedMonths = years * 12
        completedYears = years
        isEstimated = true
        if (years == 0) {
          warning = "0 approximate years cannot separate newborn (0–6d) from infant (2–11m); enter DOB or days."
        } else {
          warning = "Approximate age in years recorded without exact DOB."
        }
      }

      val group =
        when {
          exactDays <= 6 -> ScreeningAgeGroup.NEWBORN
          exactDays <= 59 -> ScreeningAgeGroup.YOUNG_INFANT
          completedYears < 1 -> ScreeningAgeGroup.INFANT
          completedYears <= 4 -> ScreeningAgeGroup.TODDLER_PRESCHOOL
          completedYears <= 9 -> ScreeningAgeGroup.CHILD
          completedYears <= 17 -> ScreeningAgeGroup.ADOLESCENT
          completedYears <= 39 -> ScreeningAgeGroup.ADULT_YOUNG
          completedYears <= 64 -> ScreeningAgeGroup.ADULT_MIDDLE
          else -> ScreeningAgeGroup.OLDER_ADULT
        }

      return ResolvedAgeProfile(
        exactDays = exactDays,
        completedMonths = completedMonths,
        completedYears = completedYears,
        ageGroup = group,
        isEstimated = isEstimated,
        uncertaintyWarning = warning,
      )
    }
  }
}
