package com.swasthsetu.asha.domain.risk

import com.swasthsetu.asha.data.model.RiskLevel
import kotlin.math.roundToInt
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

@Serializable
data class RiskRulesConfig(
  val version: String,
  val description: String = "",
  val thresholds: RiskThresholds,
  @SerialName("danger_symptoms") val dangerSymptoms: List<DangerSymptomRule> = emptyList(),
  val scoring: RiskScoringConfig,
)

@Serializable
data class RiskThresholds(
  @SerialName("bp_systolic_high") val bpSystolicHigh: Int,
  @SerialName("bp_systolic_critical") val bpSystolicCritical: Int,
  @SerialName("bp_diastolic_high") val bpDiastolicHigh: Int,
  @SerialName("bp_diastolic_critical") val bpDiastolicCritical: Int,
  @SerialName("spo2_low") val spo2Low: Int,
  @SerialName("spo2_critical") val spo2Critical: Int,
  @SerialName("temp_f_high") val tempFHigh: Double,
  @SerialName("temp_f_critical") val tempFCritical: Double,
  @SerialName("rbs_high") val rbsHigh: Int,
  @SerialName("rbs_critical") val rbsCritical: Int,
  @SerialName("hb_low") val hbLow: Double,
  @SerialName("hb_critical") val hbCritical: Double,
  @SerialName("respiratory_rate_pediatric_high") val respiratoryRatePediatricHigh: Int,
  @SerialName("respiratory_rate_pediatric_critical") val respiratoryRatePediatricCritical: Int,
  @SerialName("watery_stools_24h_high") val wateryStools24hHigh: Int,
  @SerialName("watery_stools_24h_critical") val wateryStools24hCritical: Int,
)

@Serializable
data class DangerSymptomRule(
  val id: String,
  val label: String,
  val severity: String,
)

@Serializable
data class RiskScoringConfig(
  @SerialName("critical_hit_points") val criticalHitPoints: Int,
  @SerialName("warning_hit_points") val warningHitPoints: Int,
  @SerialName("pregnant_multiplier") val pregnantMultiplier: Double,
  @SerialName("child_under_5_multiplier") val childUnder5Multiplier: Double,
  val levels: RiskScoreLevels,
)

@Serializable
data class RiskScoreLevels(
  @SerialName("HIGH_MIN_SCORE") val highMinScore: Int,
  @SerialName("MEDIUM_MIN_SCORE") val mediumMinScore: Int,
)

data class VisitRiskInput(
  val bpSystolic: Int? = null,
  val bpDiastolic: Int? = null,
  val bloodSugarRbs: Int? = null,
  val temperatureF: Double? = null,
  val spo2: Int? = null,
  val hemoglobin: Double? = null,
  val respiratoryRate: Int? = null,
  val wateryStools24h: Int? = null,
  val symptomIds: List<String> = emptyList(),
  val isPregnant: Boolean = false,
  val isChildUnder5: Boolean = false,
)

data class TriggeredRiskReason(
  val code: String,
  val label: String,
  val recordedValue: String,
  val thresholdRule: String,
  val level: RiskLevel,
)

data class RiskEvaluationOutput(
  val level: RiskLevel,
  val score: Double,
  val ruleVersion: String,
  val reasons: List<TriggeredRiskReason>,
  val primaryMeasurementSummary: String,
) {
  fun formattedReasons(): List<String> =
    reasons.map { "${it.label}: ${it.recordedValue} (${it.thresholdRule})" }
}

/**
 * Evaluates patient vitals and danger symptoms strictly from versioned `shared/risk-rules.json`
 * without inventing thresholds in UI composables.
 */
class RiskEngine(val config: RiskRulesConfig) {

  fun evaluate(input: VisitRiskInput): RiskEvaluationOutput {
    val t = config.thresholds
    val s = config.scoring
    val reasons = mutableListOf<TriggeredRiskReason>()
    var baseScore = 0
    var hasDirectCritical = false

    // Blood pressure evaluation (systolic & diastolic)
    val sys = input.bpSystolic
    val dia = input.bpDiastolic
    if (sys != null || dia != null) {
      val bpText = "${sys ?: "--"}/${dia ?: "--"} mmHg"
      val sysCritical = sys != null && sys >= t.bpSystolicCritical
      val diaCritical = dia != null && dia >= t.bpDiastolicCritical
      val sysHigh = sys != null && sys >= t.bpSystolicHigh
      val diaHigh = dia != null && dia >= t.bpDiastolicHigh

      when {
        sysCritical || diaCritical -> {
          hasDirectCritical = true
          baseScore += s.criticalHitPoints
          reasons += TriggeredRiskReason(
            code = "bp_critical",
            label = "Blood Pressure",
            recordedValue = bpText,
            thresholdRule = "Rule ≥ ${t.bpSystolicCritical}/${t.bpDiastolicCritical}",
            level = RiskLevel.CRITICAL,
          )
        }
        sysHigh || diaHigh -> {
          baseScore += s.warningHitPoints
          reasons += TriggeredRiskReason(
            code = "bp_high",
            label = "Blood Pressure",
            recordedValue = bpText,
            thresholdRule = "Rule ≥ ${t.bpSystolicHigh}/${t.bpDiastolicHigh}",
            level = RiskLevel.WARNING,
          )
        }
      }
    }

    // SpO2 oxygen saturation
    input.spo2?.let { spo2 ->
      when {
        spo2 <= t.spo2Critical -> {
          hasDirectCritical = true
          baseScore += s.criticalHitPoints
          reasons += TriggeredRiskReason(
            code = "spo2_critical",
            label = "SpO2",
            recordedValue = "$spo2%",
            thresholdRule = "Rule ≤ ${t.spo2Critical}%",
            level = RiskLevel.CRITICAL,
          )
        }
        spo2 <= t.spo2Low -> {
          baseScore += s.warningHitPoints
          reasons += TriggeredRiskReason(
            code = "spo2_low",
            label = "SpO2",
            recordedValue = "$spo2%",
            thresholdRule = "Rule ≤ ${t.spo2Low}%",
            level = RiskLevel.WARNING,
          )
        }
      }
    }

    // Body temperature (°F)
    input.temperatureF?.let { temp ->
      when {
        temp >= t.tempFCritical -> {
          hasDirectCritical = true
          baseScore += s.criticalHitPoints
          reasons += TriggeredRiskReason(
            code = "temp_critical",
            label = "Temperature",
            recordedValue = "$temp °F",
            thresholdRule = "Rule ≥ ${t.tempFCritical} °F",
            level = RiskLevel.CRITICAL,
          )
        }
        temp >= t.tempFHigh -> {
          baseScore += s.warningHitPoints
          reasons += TriggeredRiskReason(
            code = "temp_high",
            label = "Temperature",
            recordedValue = "$temp °F",
            thresholdRule = "Rule ≥ ${t.tempFHigh} °F",
            level = RiskLevel.WARNING,
          )
        }
      }
    }

    // Random Blood Sugar (RBS mg/dL)
    input.bloodSugarRbs?.let { rbs ->
      when {
        rbs >= t.rbsCritical -> {
          hasDirectCritical = true
          baseScore += s.criticalHitPoints
          reasons += TriggeredRiskReason(
            code = "rbs_critical",
            label = "Blood Sugar",
            recordedValue = "$rbs mg/dL",
            thresholdRule = "Rule ≥ ${t.rbsCritical} mg/dL",
            level = RiskLevel.CRITICAL,
          )
        }
        rbs >= t.rbsHigh -> {
          baseScore += s.warningHitPoints
          reasons += TriggeredRiskReason(
            code = "rbs_high",
            label = "Blood Sugar",
            recordedValue = "$rbs mg/dL",
            thresholdRule = "Rule ≥ ${t.rbsHigh} mg/dL",
            level = RiskLevel.WARNING,
          )
        }
      }
    }

    // Hemoglobin (g/dL)
    input.hemoglobin?.let { hb ->
      when {
        hb <= t.hbCritical -> {
          hasDirectCritical = true
          baseScore += s.criticalHitPoints
          reasons += TriggeredRiskReason(
            code = "hb_critical",
            label = "Hemoglobin",
            recordedValue = "$hb g/dL",
            thresholdRule = "Rule ≤ ${t.hbCritical} g/dL",
            level = RiskLevel.CRITICAL,
          )
        }
        hb <= t.hbLow -> {
          baseScore += s.warningHitPoints
          reasons += TriggeredRiskReason(
            code = "hb_low",
            label = "Hemoglobin",
            recordedValue = "$hb g/dL",
            thresholdRule = "Rule ≤ ${t.hbLow} g/dL",
            level = RiskLevel.WARNING,
          )
        }
      }
    }

    // Pediatric Respiratory Rate (breaths/min)
    input.respiratoryRate?.let { rr ->
      when {
        rr >= t.respiratoryRatePediatricCritical -> {
          hasDirectCritical = true
          baseScore += s.criticalHitPoints
          reasons += TriggeredRiskReason(
            code = "rr_critical",
            label = "Respiratory Rate",
            recordedValue = "$rr /min",
            thresholdRule = "Rule ≥ ${t.respiratoryRatePediatricCritical} /min",
            level = RiskLevel.CRITICAL,
          )
        }
        rr >= t.respiratoryRatePediatricHigh -> {
          baseScore += s.warningHitPoints
          reasons += TriggeredRiskReason(
            code = "rr_high",
            label = "Respiratory Rate",
            recordedValue = "$rr /min",
            thresholdRule = "Rule ≥ ${t.respiratoryRatePediatricHigh} /min",
            level = RiskLevel.WARNING,
          )
        }
      }
    }

    // Watery stools in 24h (diarrhoea severity)
    input.wateryStools24h?.let { stools ->
      when {
        stools >= t.wateryStools24hCritical -> {
          hasDirectCritical = true
          baseScore += s.criticalHitPoints
          reasons += TriggeredRiskReason(
            code = "stools_critical",
            label = "Watery Stools (24h)",
            recordedValue = "$stools episodes",
            thresholdRule = "Rule ≥ ${t.wateryStools24hCritical}",
            level = RiskLevel.CRITICAL,
          )
        }
        stools >= t.wateryStools24hHigh -> {
          baseScore += s.warningHitPoints
          reasons += TriggeredRiskReason(
            code = "stools_high",
            label = "Watery Stools (24h)",
            recordedValue = "$stools episodes",
            thresholdRule = "Rule ≥ ${t.wateryStools24hHigh}",
            level = RiskLevel.WARNING,
          )
        }
      }
    }

    // Danger symptoms matched against versioned rule definitions
    val symptomRulesById = config.dangerSymptoms.associateBy { it.id.lowercase() }
    for (rawId in input.symptomIds.distinct()) {
      val rule = symptomRulesById[rawId.trim().lowercase()] ?: continue
      if (rule.severity.equals("HIGH", ignoreCase = true)) {
        hasDirectCritical = true
        baseScore += s.criticalHitPoints
        reasons += TriggeredRiskReason(
          code = "symptom_${rule.id}",
          label = "Danger Sign",
          recordedValue = rule.label,
          thresholdRule = "High-severity symptom rule",
          level = RiskLevel.CRITICAL,
        )
      } else {
        baseScore += s.warningHitPoints
        reasons += TriggeredRiskReason(
          code = "symptom_${rule.id}",
          label = "Symptom Flag",
          recordedValue = rule.label,
          thresholdRule = "Moderate-severity symptom rule",
          level = RiskLevel.WARNING,
        )
      }
    }

    var multiplier = 1.0
    if (input.isPregnant) multiplier *= s.pregnantMultiplier
    if (input.isChildUnder5) multiplier *= s.childUnder5Multiplier
    val weightedScore = ((baseScore * multiplier) * 10.0).roundToInt() / 10.0

    val resolvedLevel =
      when {
        hasDirectCritical || weightedScore >= s.levels.highMinScore -> RiskLevel.CRITICAL
        weightedScore >= s.levels.mediumMinScore -> RiskLevel.WARNING
        else -> RiskLevel.NORMAL
      }

    val primarySummary =
      reasons.firstOrNull()?.let { "${it.label}: ${it.recordedValue}" }
        ?: listOfNotNull(
            if (sys != null && dia != null) "BP $sys/$dia" else null,
            input.temperatureF?.let { "Temp $it °F" },
            input.bloodSugarRbs?.let { "RBS $it mg/dL" },
            input.spo2?.let { "SpO2 $it%" },
          )
          .firstOrNull()
        ?: "Routine screening recorded"

    return RiskEvaluationOutput(
      level = resolvedLevel,
      score = weightedScore,
      ruleVersion = config.version,
      reasons = reasons,
      primaryMeasurementSummary = primarySummary,
    )
  }

  companion object {
    private val json = Json { ignoreUnknownKeys = true }

    fun fromJson(rawJson: String): RiskEngine {
      val parsed = json.decodeFromString<RiskRulesConfig>(rawJson)
      return RiskEngine(parsed)
    }
  }
}
