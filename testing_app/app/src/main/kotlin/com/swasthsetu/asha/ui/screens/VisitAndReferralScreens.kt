package com.swasthsetu.asha.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Call
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.ErrorOutline
import androidx.compose.material.icons.filled.LocalHospital
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.swasthsetu.asha.data.model.HealthVisit
import com.swasthsetu.asha.data.model.Patient
import com.swasthsetu.asha.data.model.PatientCategory
import com.swasthsetu.asha.data.model.ReferralStatus
import com.swasthsetu.asha.data.model.RiskLevel
import com.swasthsetu.asha.domain.risk.RiskEvaluationOutput
import com.swasthsetu.asha.domain.risk.VisitRiskInput
import com.swasthsetu.asha.ui.SwasthUiState
import com.swasthsetu.asha.ui.components.BigPrimaryButton
import com.swasthsetu.asha.ui.components.BigSecondaryButton
import com.swasthsetu.asha.ui.components.MedicalDisclaimerCard
import com.swasthsetu.asha.ui.components.NumericVitalInput
import com.swasthsetu.asha.ui.components.RiskBadge
import com.swasthsetu.asha.ui.components.ScreenTopBar
import com.swasthsetu.asha.ui.components.SelectableChip
import com.swasthsetu.asha.ui.components.SwasthCard
import com.swasthsetu.asha.ui.components.SyncPill
import com.swasthsetu.asha.ui.i18n.AppStrings
import com.swasthsetu.asha.ui.theme.BorderOutline
import com.swasthsetu.asha.ui.theme.CriticalContainer
import com.swasthsetu.asha.ui.theme.CriticalRed
import com.swasthsetu.asha.ui.theme.DarkGreen
import com.swasthsetu.asha.ui.theme.MintGreen
import com.swasthsetu.asha.ui.theme.OnCriticalContainer
import com.swasthsetu.asha.ui.theme.OnSuccessContainer
import com.swasthsetu.asha.ui.theme.OnWarningContainer
import com.swasthsetu.asha.ui.theme.PrimaryGreen
import com.swasthsetu.asha.ui.theme.SuccessContainer
import com.swasthsetu.asha.ui.theme.SurfaceBg
import com.swasthsetu.asha.ui.theme.SurfaceMuted
import com.swasthsetu.asha.ui.theme.TextMuted
import com.swasthsetu.asha.ui.theme.TextPrimary
import com.swasthsetu.asha.ui.theme.WarningAmber
import com.swasthsetu.asha.ui.theme.WarningContainer
import com.swasthsetu.asha.ui.theme.WhiteSurface

private data class SymptomChoice(
  val id: String,
  val label: String,
  val isHighDanger: Boolean = false,
)

private data class RiskBannerStyle(
  val bg: androidx.compose.ui.graphics.Color,
  val border: androidx.compose.ui.graphics.Color,
  val fg: androidx.compose.ui.graphics.Color,
  val headline: String,
)

private val PREGNANCY_DANGER_CHIPS = listOf(
  SymptomChoice("vaginal_bleeding", "Bleeding", isHighDanger = true),
  SymptomChoice("reduced_fetal_movement", "Reduced Fetal Movement", isHighDanger = true),
  SymptomChoice("dysuria_pregnancy", "Painful Urination"),
  SymptomChoice("persistent_dizziness", "Swelling / Dizziness"),
)

private val PEDIATRIC_CHIPS = listOf(
  SymptomChoice("chest_indrawing", "Chest Indrawing", isHighDanger = true),
  SymptomChoice("severe_dehydration", "Severe Dehydration", isHighDanger = true),
  SymptomChoice("convulsions", "Convulsions / Seizures", isHighDanger = true),
  SymptomChoice("unconscious", "Lethargy / Unconscious", isHighDanger = true),
)

private val GENERAL_SYMPTOM_CHIPS = listOf(
  SymptomChoice("fever", "Fever"),
  SymptomChoice("cough", "Cough"),
  SymptomChoice("headache", "Headache"),
  SymptomChoice("weakness", "Weakness"),
  SymptomChoice("breathlessness", "Breathlessness"),
  SymptomChoice("vomiting", "Vomiting"),
  SymptomChoice("diarrhea", "Diarrhea"),
  SymptomChoice("rash_with_fever", "Rash with Fever"),
)

@Composable
fun DynamicHealthVisitScreen(
  preselectedPatientId: String?,
  uiState: SwasthUiState,
  strings: AppStrings,
  ruleVersion: String,
  onEvaluateLive: (VisitRiskInput) -> RiskEvaluationOutput,
  onBack: () -> Unit,
  onSaveVisit: (
    patient: Patient,
    visitType: String,
    bpSys: Int?,
    bpDia: Int?,
    rbs: Int?,
    tempF: Double?,
    spo2: Int?,
    hb: Double?,
    respRate: Int?,
    stools: Int?,
    symptoms: List<String>,
    notes: String?,
  ) -> Pair<HealthVisit, RiskEvaluationOutput>,
  onVisitSaved: (visitId: String, patientId: String) -> Unit,
) {
  val initialPatient =
    preselectedPatientId?.let { id -> uiState.patients.firstOrNull { it.id == id } }
      ?: uiState.patients.firstOrNull()

  var selectedPatient by remember(initialPatient?.id) { mutableStateOf(initialPatient) }
  var currentStep by remember { mutableIntStateOf(if (preselectedPatientId != null) 2 else 1) }

  var bpSysText by remember { mutableStateOf("") }
  var bpDiaText by remember { mutableStateOf("") }
  var rbsText by remember { mutableStateOf("") }
  var tempText by remember { mutableStateOf("") }
  var spo2Text by remember { mutableStateOf("") }
  var hbText by remember { mutableStateOf("") }
  var respRateText by remember { mutableStateOf("") }
  var stoolsText by remember { mutableStateOf("") }
  var selectedSymptoms by remember { mutableStateOf(setOf<String>()) }
  var notesText by remember { mutableStateOf("") }
  var voiceHint by remember { mutableStateOf<String?>(null) }

  val activePatient = selectedPatient
  val isChild = activePatient?.let { it.ageYears < 5 || PatientCategory.CHILD_UNDER_5 in it.categories } == true
  val isPregnant = activePatient?.isPregnant == true

  val liveRisk =
    onEvaluateLive(
      VisitRiskInput(
        bpSystolic = bpSysText.toIntOrNull(),
        bpDiastolic = bpDiaText.toIntOrNull(),
        bloodSugarRbs = rbsText.toIntOrNull(),
        temperatureF = tempText.toDoubleOrNull(),
        spo2 = spo2Text.toIntOrNull(),
        hemoglobin = hbText.toDoubleOrNull(),
        respiratoryRate = respRateText.toIntOrNull(),
        wateryStools24h = stoolsText.toIntOrNull(),
        symptomIds = selectedSymptoms.toList(),
        isPregnant = isPregnant,
        isChildUnder5 = isChild,
      ),
    )

  val stepLabels = listOf(
    "Step 1: Patient Details",
    "Step 2: Common Vitals",
    "Step 3: Category Screening",
    "Step 4: Symptoms & Notes",
    "Step 5: Review & Save",
  )

  Column(modifier = Modifier.fillMaxSize().background(SurfaceBg)) {
    ScreenTopBar(
      title = strings.healthVisitTitle,
      onBack = onBack,
      trailing = {
        RiskBadge(riskLevel = liveRisk.level, language = uiState.auth.language)
      },
    )

    // Stepper Header + Live Risk Strip
    Surface(color = WhiteSurface, border = BorderStroke(1.dp, BorderOutline)) {
      Column(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
      ) {
        Row(
          modifier = Modifier.fillMaxWidth(),
          horizontalArrangement = Arrangement.SpaceBetween,
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Text(
            text = stepLabels[currentStep - 1],
            style = MaterialTheme.typography.labelLarge,
            color = DarkGreen,
          )
          Text(
            text = "$currentStep / 5 • Rules v$ruleVersion",
            style = MaterialTheme.typography.labelMedium,
            color = TextMuted,
          )
        }
        LinearProgressIndicator(
          progress = { currentStep / 5f },
          modifier = Modifier.fillMaxWidth().height(6.dp).clip(RoundedCornerShape(999.dp)),
          color = when (liveRisk.level) {
            RiskLevel.CRITICAL -> CriticalRed
            RiskLevel.WARNING -> WarningAmber
            RiskLevel.NORMAL -> PrimaryGreen
          },
          trackColor = SurfaceMuted,
        )

        if (liveRisk.reasons.isNotEmpty()) {
          Surface(
            shape = RoundedCornerShape(12.dp),
            color = if (liveRisk.level == RiskLevel.CRITICAL) CriticalContainer else WarningContainer,
          ) {
            Text(
              text = "Live Flag: ${liveRisk.reasons.joinToString(" • ") { "${it.label}: ${it.recordedValue}" }}",
              style = MaterialTheme.typography.labelMedium,
              color = if (liveRisk.level == RiskLevel.CRITICAL) OnCriticalContainer else OnWarningContainer,
              modifier = Modifier.fillMaxWidth().padding(10.dp),
            )
          }
        }
      }
    }

    Column(
      modifier = Modifier
        .weight(1f)
        .verticalScroll(rememberScrollState())
        .padding(16.dp),
      verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
      when (currentStep) {
        1 -> {
          SwasthCard {
            Text("Select Village Member", style = MaterialTheme.typography.headlineSmall, color = TextPrimary)
            uiState.patients.forEach { p ->
              val selected = p.id == activePatient?.id
              Surface(
                modifier = Modifier
                  .fillMaxWidth()
                  .clickable { selectedPatient = p },
                shape = RoundedCornerShape(14.dp),
                color = if (selected) MintGreen else SurfaceBg,
                border = BorderStroke(if (selected) 1.5.dp else 1.dp, if (selected) PrimaryGreen else BorderOutline),
              ) {
                Row(
                  modifier = Modifier.padding(12.dp),
                  horizontalArrangement = Arrangement.SpaceBetween,
                  verticalAlignment = Alignment.CenterVertically,
                ) {
                  Column {
                    Text("${p.fullName} • ${p.ageYears}${p.gender.code}", style = MaterialTheme.typography.titleMedium)
                    Text("${p.houseNumber}, ${p.villageName}", style = MaterialTheme.typography.bodyMedium, color = TextMuted)
                  }
                  RiskBadge(riskLevel = p.riskLevel, language = uiState.auth.language)
                }
              }
            }
          }
        }

        2 -> {
          SwasthCard {
            if (activePatient != null) {
              Surface(shape = RoundedCornerShape(12.dp), color = MintGreen) {
                Text(
                  text = "Screening: ${activePatient.fullName} (${activePatient.houseNumber})",
                  style = MaterialTheme.typography.labelLarge,
                  color = DarkGreen,
                  modifier = Modifier.fillMaxWidth().padding(10.dp),
                )
              }
            }
            Text("Common Vitals", style = MaterialTheme.typography.headlineSmall, color = TextPrimary)
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
              NumericVitalInput(
                label = "Systolic BP",
                value = bpSysText,
                onValueChange = { bpSysText = it.take(3) },
                unit = "mmHg",
                placeholder = "120",
                modifier = Modifier.weight(1f),
              )
              NumericVitalInput(
                label = "Diastolic BP",
                value = bpDiaText,
                onValueChange = { bpDiaText = it.take(3) },
                unit = "mmHg",
                placeholder = "80",
                modifier = Modifier.weight(1f),
              )
            }
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
              NumericVitalInput(
                label = "Blood Sugar",
                value = rbsText,
                onValueChange = { rbsText = it.take(3) },
                unit = "mg/dL",
                placeholder = "110",
                modifier = Modifier.weight(1f),
              )
              NumericVitalInput(
                label = "Temperature",
                value = tempText,
                onValueChange = { tempText = it.take(5) },
                unit = "°F",
                placeholder = "98.6",
                allowDecimal = true,
                modifier = Modifier.weight(1f),
              )
            }
            NumericVitalInput(
              label = "SpO2 Oxygen Saturation",
              value = spo2Text,
              onValueChange = { spo2Text = it.take(3) },
              unit = "%",
              placeholder = "98",
            )
          }
        }

        3 -> {
          SwasthCard {
            Text("Category-Specific Checks", style = MaterialTheme.typography.headlineSmall, color = TextPrimary)
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
              NumericVitalInput(
                label = "Hemoglobin (Hb)",
                value = hbText,
                onValueChange = { hbText = it.take(4) },
                unit = "g/dL",
                placeholder = "11.0",
                allowDecimal = true,
                modifier = Modifier.weight(1f),
              )
              NumericVitalInput(
                label = if (isChild) "Resp. Rate (Child)" else "Respiratory Rate",
                value = respRateText,
                onValueChange = { respRateText = it.take(3) },
                unit = "/min",
                placeholder = "22",
                modifier = Modifier.weight(1f),
              )
            }
            NumericVitalInput(
              label = "Watery Stools in Last 24h",
              value = stoolsText,
              onValueChange = { stoolsText = it.take(2) },
              unit = "count",
              placeholder = "0",
            )

            if (isPregnant) {
              Spacer(Modifier.height(4.dp))
              Text("Pregnancy Danger Signs", style = MaterialTheme.typography.titleMedium, color = OnCriticalContainer)
              PREGNANCY_DANGER_CHIPS.chunked(2).forEach { pair ->
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                  pair.forEach { chip ->
                    val active = chip.id in selectedSymptoms
                    SelectableChip(
                      label = chip.label,
                      selected = active,
                      dangerStyle = chip.isHighDanger,
                      onClick = {
                        selectedSymptoms =
                          if (active) selectedSymptoms - chip.id else selectedSymptoms + chip.id
                      },
                      modifier = Modifier.weight(1f),
                    )
                  }
                }
              }
            }

            if (isChild) {
              Spacer(Modifier.height(4.dp))
              Text("Pediatric Danger Signs", style = MaterialTheme.typography.titleMedium, color = OnCriticalContainer)
              PEDIATRIC_CHIPS.chunked(2).forEach { pair ->
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                  pair.forEach { chip ->
                    val active = chip.id in selectedSymptoms
                    SelectableChip(
                      label = chip.label,
                      selected = active,
                      dangerStyle = chip.isHighDanger,
                      onClick = {
                        selectedSymptoms =
                          if (active) selectedSymptoms - chip.id else selectedSymptoms + chip.id
                      },
                      modifier = Modifier.weight(1f),
                    )
                  }
                }
              }
            }
          }
        }

        4 -> {
          SwasthCard {
            Text("Symptoms & Field Notes", style = MaterialTheme.typography.headlineSmall, color = TextPrimary)
            GENERAL_SYMPTOM_CHIPS.chunked(2).forEach { pair ->
              Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                pair.forEach { chip ->
                  val active = chip.id in selectedSymptoms
                  SelectableChip(
                    label = chip.label,
                    selected = active,
                    onClick = {
                      selectedSymptoms =
                        if (active) selectedSymptoms - chip.id else selectedSymptoms + chip.id
                    },
                    modifier = Modifier.weight(1f),
                  )
                }
              }
            }

            Row(
              modifier = Modifier.fillMaxWidth(),
              verticalAlignment = Alignment.CenterVertically,
              horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
              OutlinedTextField(
                value = notesText,
                onValueChange = { notesText = it },
                label = { Text("Visit Note (EN / हिंदी)") },
                placeholder = { Text("Describe observations safely...") },
                modifier = Modifier.weight(1f),
                shape = RoundedCornerShape(14.dp),
              )
              IconButton(
                onClick = {
                  voiceHint =
                    if (uiState.auth.voiceInputEnabled) {
                      "On-device voice note not supported on this emulator; please type note above."
                    } else {
                      "Voice input disabled in Profile settings."
                    }
                },
                modifier = Modifier
                  .size(52.dp)
                  .clip(RoundedCornerShape(14.dp))
                  .background(MintGreen),
              ) {
                Icon(Icons.Filled.Mic, contentDescription = "Voice input", tint = DarkGreen)
              }
            }
            if (voiceHint != null) {
              Text(voiceHint!!, style = MaterialTheme.typography.bodyMedium, color = TextMuted)
            }
          }
        }

        5 -> {
          SwasthCard(
            borderColor = when (liveRisk.level) {
              RiskLevel.CRITICAL -> CriticalRed
              RiskLevel.WARNING -> WarningAmber
              RiskLevel.NORMAL -> PrimaryGreen
            },
          ) {
            Text("Review Offline Screening", style = MaterialTheme.typography.headlineSmall)
            Text(
              text = "Patient: ${activePatient?.fullName ?: "Member"} • ${activePatient?.houseNumber ?: ""}",
              style = MaterialTheme.typography.titleMedium,
            )
            Text(
              text = "Predicted Triage: ${liveRisk.level.name} (Score ${liveRisk.score}, Rules v${liveRisk.ruleVersion})",
              style = MaterialTheme.typography.bodyMedium,
              color = TextPrimary,
            )
            if (liveRisk.reasons.isNotEmpty()) {
              liveRisk.reasons.forEach { reason ->
                Text(
                  text = "• ${reason.label}: ${reason.recordedValue} (${reason.thresholdRule})",
                  style = MaterialTheme.typography.bodyMedium,
                  color = TextMuted,
                )
              }
            } else {
              Text("No warning or critical threshold triggered.", style = MaterialTheme.typography.bodyMedium, color = DarkGreen)
            }
            Surface(shape = RoundedCornerShape(12.dp), color = MintGreen) {
              Text(
                text = "Record will receive a client UUID and queue safely in SQLite for offline-first sync.",
                style = MaterialTheme.typography.bodyMedium,
                color = DarkGreen,
                modifier = Modifier.fillMaxWidth().padding(10.dp),
              )
            }
          }
          MedicalDisclaimerCard(text = strings.screeningDisclaimer)
        }
      }
    }

    // Wizard Footer Navigation
    Surface(color = WhiteSurface, border = BorderStroke(1.dp, BorderOutline)) {
      Row(
        modifier = Modifier
          .fillMaxWidth()
          .padding(16.dp),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
      ) {
        if (currentStep > 1) {
          BigSecondaryButton(
            text = "Previous",
            onClick = { currentStep -= 1 },
            modifier = Modifier.weight(1f),
          )
        }
        if (currentStep < 5) {
          BigPrimaryButton(
            text = "Next Step",
            enabled = activePatient != null,
            onClick = { currentStep += 1 },
            modifier = Modifier.weight(1.4f),
          )
        } else {
          BigPrimaryButton(
            text = strings.saveHealthVisit,
            enabled = activePatient != null,
            onClick = {
              val p = activePatient ?: return@BigPrimaryButton
              val visitType =
                when {
                  isPregnant -> "ANC Screening Visit"
                  isChild -> "Pediatric Screening Visit"
                  else -> "Home Health Visit"
                }
              val (saved, _) = onSaveVisit(
                p,
                visitType,
                bpSysText.toIntOrNull(),
                bpDiaText.toIntOrNull(),
                rbsText.toIntOrNull(),
                tempText.toDoubleOrNull(),
                spo2Text.toIntOrNull(),
                hbText.toDoubleOrNull(),
                respRateText.toIntOrNull(),
                stoolsText.toIntOrNull(),
                selectedSymptoms.toList(),
                notesText,
              )
              onVisitSaved(saved.id, p.id)
            },
            modifier = Modifier.weight(1.6f),
          )
        }
      }
    }
  }
}

@Composable
fun RiskResultScreen(
  visit: HealthVisit?,
  patient: Patient?,
  strings: AppStrings,
  onBackHome: () -> Unit,
  onProceedToReferral: (String, String?) -> Unit,
) {
  Column(modifier = Modifier.fillMaxSize().background(SurfaceBg)) {
    ScreenTopBar(
      title = strings.riskAssessmentTitle,
      onBack = onBackHome,
      trailing = {
        Surface(shape = RoundedCornerShape(999.dp), color = MintGreen) {
          Text(
            text = "${strings.onDeviceRulesChip} v${visit?.ruleVersion ?: "1.0.0"}",
            style = MaterialTheme.typography.labelMedium,
            color = DarkGreen,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
          )
        }
      },
    )

    val riskLevel = visit?.riskLevel ?: patient?.riskLevel ?: RiskLevel.NORMAL
    val style =
      when (riskLevel) {
        RiskLevel.CRITICAL ->
          RiskBannerStyle(CriticalContainer, CriticalRed, OnCriticalContainer, strings.criticalRiskTitle)
        RiskLevel.WARNING ->
          RiskBannerStyle(WarningContainer, WarningAmber, OnWarningContainer, strings.warningRiskTitle)
        RiskLevel.NORMAL ->
          RiskBannerStyle(SuccessContainer, PrimaryGreen, OnSuccessContainer, strings.normalRiskTitle)
      }

    Column(
      modifier = Modifier
        .fillMaxSize()
        .verticalScroll(rememberScrollState())
        .padding(16.dp),
      verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
      Surface(
        shape = RoundedCornerShape(22.dp),
        color = style.bg,
        border = BorderStroke(2.dp, style.border),
      ) {
        Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
          ) {
            Icon(
              imageVector = when (riskLevel) {
                RiskLevel.CRITICAL -> Icons.Filled.ErrorOutline
                RiskLevel.WARNING -> Icons.Filled.Warning
                RiskLevel.NORMAL -> Icons.Filled.CheckCircle
              },
              contentDescription = null,
              tint = style.fg,
              modifier = Modifier.size(34.dp),
            )
            if (visit != null) SyncPill(status = visit.syncStatus)
          }

          Text(
            text = style.headline,
            style = MaterialTheme.typography.headlineMedium,
            color = style.fg,
          )
          Text(
            text = "${patient?.fullName ?: visit?.patientName ?: "Patient"} • ${patient?.houseNumber ?: "Local Record"}",
            style = MaterialTheme.typography.titleMedium,
            color = TextPrimary,
          )

          if (visit != null) {
            Surface(shape = RoundedCornerShape(14.dp), color = WhiteSurface) {
              Column(modifier = Modifier.fillMaxWidth().padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text("Triggered Measurement & Rules:", style = MaterialTheme.typography.labelLarge, color = TextPrimary)
                if (visit.riskReasons.isEmpty()) {
                  Text("• All recorded measurements within normal thresholds.", style = MaterialTheme.typography.bodyMedium)
                } else {
                  visit.riskReasons.forEach { reason ->
                    Text("• $reason", style = MaterialTheme.typography.bodyMedium, color = style.fg)
                  }
                }
              }
            }
          }
        }
      }

      if (riskLevel == RiskLevel.CRITICAL && patient != null) {
        BigPrimaryButton(
          text = strings.proceedCriticalReferral,
          containerColor = CriticalRed,
          onClick = { onProceedToReferral(patient.id, visit?.id) },
        )
      }

      BigSecondaryButton(
        text = "Done • Return Home",
        onClick = onBackHome,
      )

      MedicalDisclaimerCard(text = strings.screeningDisclaimer)
    }
  }
}

@Composable
fun CriticalReferralScreen(
  patient: Patient?,
  latestVisit: HealthVisit?,
  uiState: SwasthUiState,
  strings: AppStrings,
  onBack: () -> Unit,
  onMarkReferred: (String) -> Unit,
) {
  val context = LocalContext.current
  val user = uiState.dashboard.user

  Column(modifier = Modifier.fillMaxSize().background(SurfaceBg)) {
    ScreenTopBar(
      title = strings.urgentReferralTitle,
      onBack = onBack,
      trailing = {
        Surface(shape = RoundedCornerShape(999.dp), color = CriticalContainer) {
          Text(
            text = patient?.referralStatus?.label ?: "Pending",
            style = MaterialTheme.typography.labelMedium,
            color = OnCriticalContainer,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
          )
        }
      },
    )

    Column(
      modifier = Modifier
        .fillMaxSize()
        .verticalScroll(rememberScrollState())
        .padding(16.dp),
      verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
      // Red Critical Referral Header Card
      Surface(
        shape = RoundedCornerShape(22.dp),
        color = CriticalContainer,
        border = BorderStroke(2.dp, CriticalRed),
      ) {
        Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
          Text("CRITICAL RISK ALERT", style = MaterialTheme.typography.labelLarge, color = CriticalRed)
          Text(
            text = "${patient?.fullName ?: "Patient"} • ${patient?.ageYears ?: 0}${patient?.gender?.code ?: ""}",
            style = MaterialTheme.typography.headlineMedium,
            color = OnCriticalContainer,
          )
          Text(
            text = "${patient?.houseNumber ?: ""}, ${patient?.villageName ?: user.villageName}",
            style = MaterialTheme.typography.bodyMedium,
            color = TextPrimary,
          )
        }
      }

      SwasthCard {
        Text("Reasons for Critical Risk", style = MaterialTheme.typography.titleMedium, color = TextPrimary)
        val reasons = latestVisit?.riskReasons?.takeIf { it.isNotEmpty() }
          ?: listOf(patient?.latestReason ?: "High clinical screening threshold crossed")
        reasons.forEach { reason ->
          Surface(shape = RoundedCornerShape(12.dp), color = SurfaceBg) {
            Text(
              text = "• $reason",
              style = MaterialTheme.typography.bodyMedium,
              color = OnCriticalContainer,
              modifier = Modifier.fillMaxWidth().padding(10.dp),
            )
          }
        }
      }

      SwasthCard {
        Row(
          verticalAlignment = Alignment.CenterVertically,
          horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
          Box(
            modifier = Modifier
              .size(44.dp)
              .clip(CircleShape)
              .background(MintGreen),
            contentAlignment = Alignment.Center,
          ) {
            Icon(Icons.Filled.LocalHospital, contentDescription = null, tint = DarkGreen)
          }
          Column {
            Text("Nearest Primary Health Centre", style = MaterialTheme.typography.labelMedium, color = TextMuted)
            Text(user.phcName, style = MaterialTheme.typography.titleMedium, color = TextPrimary)
            Text(user.phcPhone, style = MaterialTheme.typography.bodyMedium, color = DarkGreen)
          }
        }

        BigPrimaryButton(
          text = "${strings.callPhc} (${user.phcPhone})",
          containerColor = CriticalRed,
          leadingIcon = Icons.Filled.Call,
          onClick = {
            val dialIntent = Intent(Intent.ACTION_DIAL).apply {
              data = Uri.parse("tel:${user.phcPhone.replace(" ", "")}")
            }
            runCatching { context.startActivity(dialIntent) }
          },
        )

        val alreadyReferred = patient?.referralStatus == ReferralStatus.REFERRED
        BigPrimaryButton(
          text = if (alreadyReferred) "Referred to PHC ✓" else strings.markReferred,
          enabled = patient != null && !alreadyReferred,
          containerColor = PrimaryGreen,
          leadingIcon = Icons.Filled.CheckCircle,
          onClick = {
            patient?.let { onMarkReferred(it.id) }
          },
        )
      }

      SwasthCard(containerColor = MintGreen, borderColor = PrimaryGreen) {
        Text("Approved Guidance", style = MaterialTheme.typography.titleMedium, color = DarkGreen)
        Text(
          text = "Keep the patient calm and seated or in left-lateral rest if pregnant. Arrange immediate accompanied transport to PHC Mohanlalganj with their physical card / digital record.",
          style = MaterialTheme.typography.bodyMedium,
          color = TextPrimary,
        )
      }

      MedicalDisclaimerCard(text = strings.screeningDisclaimer)
    }
  }
}
