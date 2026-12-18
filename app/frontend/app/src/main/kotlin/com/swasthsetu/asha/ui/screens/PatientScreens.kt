package com.swasthsetu.asha.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.MedicalServices
import androidx.compose.material.icons.filled.MonitorHeart
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Thermostat
import androidx.compose.material.icons.filled.VerifiedUser
import androidx.compose.material.icons.filled.WaterDrop
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.swasthsetu.asha.data.local.PatientPhotoStorage
import com.swasthsetu.asha.data.model.HealthVisit
import com.swasthsetu.asha.data.model.PatientDetailSnapshot
import com.swasthsetu.asha.data.model.RiskLevel
import com.swasthsetu.asha.ui.SwasthUiState
import com.swasthsetu.asha.ui.components.BigPrimaryButton
import com.swasthsetu.asha.ui.components.MiniSparkline
import com.swasthsetu.asha.ui.components.PatientPhotoCaptureCard
import com.swasthsetu.asha.ui.components.RiskBadge
import com.swasthsetu.asha.ui.components.ScreenTopBar
import com.swasthsetu.asha.ui.components.SwasthCard
import com.swasthsetu.asha.ui.components.SyncPill
import com.swasthsetu.asha.ui.i18n.AppStrings
import com.swasthsetu.asha.ui.theme.BorderOutline
import com.swasthsetu.asha.ui.theme.CriticalRed
import com.swasthsetu.asha.ui.theme.DarkGreen
import com.swasthsetu.asha.ui.theme.MintGreen
import com.swasthsetu.asha.ui.theme.PrimaryGreen
import com.swasthsetu.asha.ui.theme.SurfaceBg
import com.swasthsetu.asha.ui.theme.SurfaceMuted
import com.swasthsetu.asha.ui.theme.SwasthSpacing
import com.swasthsetu.asha.ui.theme.TabularHeadlineStyle
import com.swasthsetu.asha.ui.theme.TextMuted
import com.swasthsetu.asha.ui.theme.TextPrimary
import com.swasthsetu.asha.ui.theme.WarningAmber

@Composable
fun PatientProfileScreen(
  detail: PatientDetailSnapshot?,
  uiState: SwasthUiState,
  strings: AppStrings,
  onBack: () -> Unit,
  onStartNewVisit: (String) -> Unit,
  onViewHistory: (String) -> Unit,
  onMarkFollowUpDone: (String) -> Unit,
  onProceedToReferral: (String) -> Unit,
  onUpdatePhoto: (String, String?) -> Unit,
) {
  Column(modifier = Modifier.fillMaxSize().background(SurfaceBg)) {
    ScreenTopBar(
      title = strings.patientProfileTitle,
      onBack = onBack,
      trailing = {
        detail?.let { RiskBadge(riskLevel = it.patient.riskLevel, language = uiState.auth.language) }
      },
    )

    if (detail == null) {
      Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        Text("Patient record not found offline.", color = TextMuted)
      }
      return
    }

    val p = detail.patient
    val chronological = detail.visits.reversed()
    val latestVisit = detail.visits.firstOrNull()

    LazyColumn(
      modifier = Modifier.fillMaxSize(),
      contentPadding = PaddingValues(16.dp),
      verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
      // Identity Card
      item {
        val profileBitmap = remember(p.photoPath) { PatientPhotoStorage.decodeBitmap(p.photoPath) }
        SwasthCard(
          borderColor = if (p.riskLevel == RiskLevel.CRITICAL) CriticalRed else BorderOutline,
        ) {
          Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(14.dp),
          ) {
            Box(
              modifier = Modifier
                .size(68.dp)
                .clip(CircleShape)
                .background(MintGreen)
                .border(2.dp, if (profileBitmap != null) PrimaryGreen else BorderOutline, CircleShape),
              contentAlignment = Alignment.Center,
            ) {
              if (profileBitmap != null) {
                Image(
                  bitmap = profileBitmap.asImageBitmap(),
                  contentDescription = p.fullName,
                  contentScale = ContentScale.Crop,
                  modifier = Modifier.fillMaxSize(),
                )
              } else {
                Icon(
                  imageVector = Icons.Filled.Person,
                  contentDescription = null,
                  tint = DarkGreen,
                  modifier = Modifier.size(34.dp),
                )
              }
            }
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
              Text(
                text = p.fullName,
                style = MaterialTheme.typography.headlineMedium,
                color = TextPrimary,
              )
              val ageText = if (p.ageYears < 2 && p.ageMonths != null) "${p.ageMonths} mo" else "${p.ageYears} yrs"
              val genderFull = when (p.gender.code) {
                "F" -> "Female"
                "M" -> "Male"
                else -> "Other"
              }
              Text(
                text = "$ageText • $genderFull • ${p.houseNumber}, ${p.villageName}",
                style = MaterialTheme.typography.bodyMedium,
                color = TextMuted,
              )
              if (profileBitmap != null) {
                Row(
                  verticalAlignment = Alignment.CenterVertically,
                  horizontalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                  Icon(
                    imageVector = Icons.Filled.VerifiedUser,
                    contentDescription = null,
                    tint = DarkGreen,
                    modifier = Modifier.size(14.dp),
                  )
                  Text(
                    text = "ID & Gender Photo Verified",
                    style = MaterialTheme.typography.labelMedium,
                    color = DarkGreen,
                  )
                }
              }
            }
          }
          Text(
            text = "ASHA: ${p.ashaName}",
            style = MaterialTheme.typography.bodyMedium,
            color = DarkGreen,
          )

          LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            items(p.categories) { cat ->
              Surface(shape = RoundedCornerShape(999.dp), color = MintGreen) {
                val suffix =
                  if (cat.id == "pregnant" && p.gestationWeeks != null) " (${p.gestationWeeks}w)" else ""
                Text(
                  text = "${cat.localizedLabel(uiState.auth.language)}$suffix",
                  color = DarkGreen,
                  style = MaterialTheme.typography.labelMedium,
                  modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                )
              }
            }
          }

          Row(
            modifier = Modifier
              .fillMaxWidth()
              .background(SurfaceBg, RoundedCornerShape(14.dp))
              .padding(12.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
          ) {
            MetaCol("Last Visit", p.lastVisitAt?.take(10) ?: "None")
            MetaCol("Follow-up", p.nextFollowUpAt?.take(10) ?: "TBD")
            MetaCol("Referral", p.referralStatus.label)
          }

          BigPrimaryButton(
            text = "Start New Visit",
            leadingIcon = Icons.Filled.MedicalServices,
            onClick = { onStartNewVisit(p.id) },
          )

          if (p.riskLevel == RiskLevel.CRITICAL) {
            BigPrimaryButton(
              text = strings.proceedCriticalReferral,
              containerColor = CriticalRed,
              onClick = { onProceedToReferral(p.id) },
            )
          }

          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
          ) {
            ActionPillButton(
              text = "View History",
              icon = Icons.Filled.History,
              onClick = { onViewHistory(p.id) },
              modifier = Modifier.weight(1f),
            )
            ActionPillButton(
              text = "Mark Follow-up",
              icon = Icons.Filled.CheckCircle,
              onClick = { onMarkFollowUpDone(p.id) },
              modifier = Modifier.weight(1f),
            )
          }
        }
      }

      item {
        PatientPhotoCaptureCard(
          photoPath = p.photoPath,
          strings = strings,
          onPhotoChanged = { newPath -> onUpdatePhoto(p.id, newPath) },
        )
      }

      // 2x2 Vital Trends
      item {
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
          Text(strings.vitalTrendsTitle, style = MaterialTheme.typography.headlineSmall, color = TextPrimary)
          val bpPoints = chronological.mapNotNull { it.bpSystolic?.toFloat() }
          val tempPoints = chronological.mapNotNull { it.temperatureF?.toFloat() }
          val rbsPoints = chronological.mapNotNull { it.bloodSugarRbs?.toFloat() }
          val spo2Points = chronological.mapNotNull { it.spo2?.toFloat() }

          Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            VitalTrendCard(
              title = "Blood Pressure",
              latestText =
                if (latestVisit?.bpSystolic != null && latestVisit.bpDiastolic != null)
                  "${latestVisit.bpSystolic}/${latestVisit.bpDiastolic}"
                else "--/--",
              unit = "mmHg",
              points = bpPoints,
              color = if ((latestVisit?.bpSystolic ?: 0) >= 160) CriticalRed else PrimaryGreen,
              modifier = Modifier.weight(1f),
            )
            VitalTrendCard(
              title = "Temperature",
              latestText = latestVisit?.temperatureF?.toString() ?: "--",
              unit = "°F",
              points = tempPoints,
              color = if ((latestVisit?.temperatureF ?: 0.0) >= 100.4) WarningAmber else PrimaryGreen,
              modifier = Modifier.weight(1f),
            )
          }
          Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            VitalTrendCard(
              title = "Blood Sugar",
              latestText = latestVisit?.bloodSugarRbs?.toString() ?: "--",
              unit = "mg/dL",
              points = rbsPoints,
              color = if ((latestVisit?.bloodSugarRbs ?: 0) >= 200) WarningAmber else PrimaryGreen,
              modifier = Modifier.weight(1f),
            )
            VitalTrendCard(
              title = "SpO2",
              latestText = latestVisit?.spo2?.let { "$it%" } ?: "--",
              unit = "oxygen",
              points = spo2Points,
              color = if ((latestVisit?.spo2 ?: 100) <= 94) CriticalRed else PrimaryGreen,
              modifier = Modifier.weight(1f),
            )
          }
        }
      }

      // Doctor Advice Banner if present
      detail.doctorAdvice?.let { advice ->
        item {
          SwasthCard(borderColor = PrimaryGreen, containerColor = MintGreen) {
            Text("Doctor's Advice (${advice.authorName})", style = MaterialTheme.typography.titleMedium, color = DarkGreen)
            Text(advice.message, style = MaterialTheme.typography.bodyMedium, color = TextPrimary)
          }
        }
      }

      // Recent Visits
      item {
        Text(strings.recentVisitsTitle, style = MaterialTheme.typography.headlineSmall, color = TextPrimary)
      }
      items(detail.visits.take(3), key = { it.id }) { v ->
        VisitSummaryRowCard(visit = v, uiState = uiState, onClick = { onViewHistory(p.id) })
      }
    }
  }
}

@Composable
fun PatientVisitHistoryScreen(
  patientId: String?,
  uiState: SwasthUiState,
  strings: AppStrings,
  onBack: (() -> Unit)?,
  onOpenPatient: (String) -> Unit,
) {
  val visits =
    if (patientId != null) uiState.allVisits.filter { it.patientId == patientId }
    else uiState.allVisits
  val patientName =
    patientId?.let { id -> uiState.patients.firstOrNull { it.id == id }?.fullName }

  val chronological = visits.reversed()

  Column(modifier = Modifier.fillMaxSize().background(SurfaceBg)) {
    ScreenTopBar(
      title = if (patientName != null) "$patientName • ${strings.visitHistoryTitle}" else strings.visitHistoryTitle,
      onBack = onBack,
      trailing = {
        Surface(shape = RoundedCornerShape(999.dp), color = SurfaceMuted) {
          Text(
            text = "${visits.size} Visits",
            style = MaterialTheme.typography.labelMedium,
            color = TextMuted,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
          )
        }
      },
    )

    LazyColumn(
      modifier = Modifier.fillMaxSize(),
      contentPadding = PaddingValues(
        start = 16.dp,
        end = 16.dp,
        top = 14.dp,
        bottom = if (onBack == null) SwasthSpacing.BottomNavClearance else 24.dp,
      ),
      verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
      if (patientId != null && visits.isNotEmpty()) {
        item {
          Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            VitalTrendCard(
              title = "BP Trend",
              latestText =
                visits.firstOrNull()?.let {
                  if (it.bpSystolic != null && it.bpDiastolic != null) "${it.bpSystolic}/${it.bpDiastolic}" else "--"
                } ?: "--",
              unit = "mmHg",
              points = chronological.mapNotNull { it.bpSystolic?.toFloat() },
              color = PrimaryGreen,
              modifier = Modifier.weight(1f),
            )
            VitalTrendCard(
              title = "Temp Trend",
              latestText = visits.firstOrNull()?.temperatureF?.toString() ?: "--",
              unit = "°F",
              points = chronological.mapNotNull { it.temperatureF?.toFloat() },
              color = WarningAmber,
              modifier = Modifier.weight(1f),
            )
          }
        }
      }

      if (visits.isEmpty()) {
        item {
          SwasthCard {
            Text("No visits recorded yet", style = MaterialTheme.typography.titleMedium)
            Text("Recorded health visits stay stored offline on this device cleanly.", color = TextMuted)
          }
        }
      } else {
        items(visits, key = { it.id }) { visit ->
          VisitSummaryRowCard(
            visit = visit,
            uiState = uiState,
            showPatientName = patientId == null,
            onClick = { onOpenPatient(visit.patientId) },
          )
        }
      }
    }
  }
}

@Composable
private fun VisitSummaryRowCard(
  visit: HealthVisit,
  uiState: SwasthUiState,
  showPatientName: Boolean = false,
  onClick: () -> Unit,
) {
  SwasthCard(
    borderColor = if (visit.riskLevel == RiskLevel.CRITICAL) CriticalRed else BorderOutline,
    onClick = onClick,
  ) {
    Row(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.SpaceBetween,
      verticalAlignment = Alignment.Top,
    ) {
      Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
        if (showPatientName) {
          Text(visit.patientName, style = MaterialTheme.typography.titleMedium, color = TextPrimary)
        }
        Text(visit.visitType, style = MaterialTheme.typography.labelLarge, color = DarkGreen)
        Text(visit.recordedAt.replace("T", " ").take(16) + " UTC", style = MaterialTheme.typography.bodyMedium, color = TextMuted)
      }
      Column(horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(4.dp)) {
        RiskBadge(riskLevel = visit.riskLevel, language = uiState.auth.language)
        SyncPill(status = visit.syncStatus)
      }
    }

    val vitalsChips = buildList {
      if (visit.bpSystolic != null && visit.bpDiastolic != null) add("BP ${visit.bpSystolic}/${visit.bpDiastolic}")
      if (visit.temperatureF != null) add("Temp ${visit.temperatureF} °F")
      if (visit.bloodSugarRbs != null) add("RBS ${visit.bloodSugarRbs}")
      if (visit.spo2 != null) add("SpO2 ${visit.spo2}%")
      if (visit.hemoglobin != null) add("Hb ${visit.hemoglobin}")
    }
    if (vitalsChips.isNotEmpty()) {
      LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        items(vitalsChips) { chip ->
          Surface(shape = RoundedCornerShape(10.dp), color = SurfaceBg, border = BorderStroke(1.dp, BorderOutline)) {
            Text(
              text = chip,
              style = MaterialTheme.typography.labelMedium,
              color = TextPrimary,
              modifier = Modifier.padding(horizontal = 9.dp, vertical = 5.dp),
            )
          }
        }
      }
    }

    if (visit.riskReasons.isNotEmpty()) {
      Text(
        text = visit.riskReasons.joinToString(" • "),
        style = MaterialTheme.typography.bodyMedium,
        color = TextPrimary,
      )
    }

    if (!visit.notes.isNullOrBlank()) {
      Text(
        text = "Note: ${visit.notes}",
        style = MaterialTheme.typography.bodyMedium,
        color = TextMuted,
      )
    }
  }
}

@Composable
private fun VitalTrendCard(
  title: String,
  latestText: String,
  unit: String,
  points: List<Float>,
  color: Color,
  modifier: Modifier = Modifier,
) {
  SwasthCard(modifier = modifier, contentPadding = PaddingValues(12.dp)) {
    Text(title, style = MaterialTheme.typography.labelLarge, color = TextMuted)
    Row(verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
      Text(latestText, style = TabularHeadlineStyle, color = TextPrimary)
      Text(unit, style = MaterialTheme.typography.labelMedium, color = TextMuted)
    }
    MiniSparkline(points = points, lineColor = color)
  }
}

@Composable
private fun MetaCol(label: String, value: String) {
  Column {
    Text(label, style = MaterialTheme.typography.labelMedium, color = TextMuted)
    Text(value, style = MaterialTheme.typography.labelLarge, color = TextPrimary, fontWeight = FontWeight.SemiBold)
  }
}

@Composable
private fun ActionPillButton(
  text: String,
  icon: androidx.compose.ui.graphics.vector.ImageVector,
  onClick: () -> Unit,
  modifier: Modifier = Modifier,
) {
  Surface(
    modifier = modifier.clickable(onClick = onClick),
    shape = RoundedCornerShape(14.dp),
    color = MintGreen,
    border = BorderStroke(1.dp, BorderOutline),
  ) {
    Row(
      modifier = Modifier.padding(horizontal = 10.dp, vertical = 11.dp),
      horizontalArrangement = Arrangement.Center,
      verticalAlignment = Alignment.CenterVertically,
    ) {
      Icon(icon, contentDescription = null, tint = DarkGreen, modifier = Modifier.size(16.dp))
      Spacer(Modifier.size(6.dp))
      Text(text, style = MaterialTheme.typography.labelLarge, color = DarkGreen, maxLines = 1)
    }
  }
}
