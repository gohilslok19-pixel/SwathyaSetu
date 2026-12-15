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
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Help
import androidx.compose.material.icons.automirrored.filled.Logout
import androidx.compose.material.icons.filled.BarChart
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.CloudOff
import androidx.compose.material.icons.filled.CloudSync
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.NotificationsActive
import androidx.compose.material.icons.filled.Pin
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Security
import androidx.compose.material.icons.filled.Sync
import androidx.compose.material.icons.filled.Translate
import androidx.compose.material.icons.filled.VolunteerActivism
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import com.swasthsetu.asha.R
import com.swasthsetu.asha.data.model.AdvisoryType
import com.swasthsetu.asha.data.model.AppLanguage
import com.swasthsetu.asha.data.model.DataSourceMode
import com.swasthsetu.asha.data.model.FollowUpBucket
import com.swasthsetu.asha.data.model.SyncActivityItem
import com.swasthsetu.asha.data.model.SyncStatus
import com.swasthsetu.asha.data.sync.SyncBatchPlanner
import com.swasthsetu.asha.ui.SwasthUiState
import com.swasthsetu.asha.ui.components.BigPrimaryButton
import com.swasthsetu.asha.ui.components.BigSecondaryButton
import com.swasthsetu.asha.ui.components.LanguageTogglePill
import com.swasthsetu.asha.ui.components.NetworkStatusChip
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
import com.swasthsetu.asha.ui.theme.MonoTextStyle
import com.swasthsetu.asha.ui.theme.OnCriticalContainer
import com.swasthsetu.asha.ui.theme.OnWarningContainer
import com.swasthsetu.asha.ui.theme.PrimaryGreen
import com.swasthsetu.asha.ui.theme.SurfaceBg
import com.swasthsetu.asha.ui.theme.SurfaceMuted
import com.swasthsetu.asha.ui.theme.SwasthSpacing
import com.swasthsetu.asha.ui.theme.TabularHeadlineStyle
import com.swasthsetu.asha.ui.theme.TextMuted
import com.swasthsetu.asha.ui.theme.TextPrimary
import com.swasthsetu.asha.ui.theme.WarningAmber
import com.swasthsetu.asha.ui.theme.WarningContainer
import com.swasthsetu.asha.ui.theme.WhiteSurface

@Composable
fun OfflineSyncStatusScreen(
  uiState: SwasthUiState,
  strings: AppStrings,
  onBack: () -> Unit,
  onToggleOnline: () -> Unit,
  onSyncNow: () -> Unit,
  onInspectActivity: (String) -> Unit,
) {
  val summary = uiState.syncSummary

  Column(modifier = Modifier.fillMaxSize().background(SurfaceBg)) {
    ScreenTopBar(
      title = strings.syncStatusTitle,
      onBack = onBack,
      trailing = {
        NetworkStatusChip(
          isOnline = uiState.isOnline,
          onToggle = onToggleOnline,
          strings = strings,
        )
      },
    )

    LazyColumn(
      modifier = Modifier.fillMaxSize(),
      contentPadding = PaddingValues(16.dp),
      verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
      item {
        SwasthCard {
          Image(
            painter = painterResource(id = R.drawable.illustration_sync_hero),
            contentDescription = "Offline device sync diagram",
            contentScale = ContentScale.Crop,
            modifier = Modifier
              .fillMaxWidth()
              .height(165.dp)
              .clip(RoundedCornerShape(16.dp)),
          )
          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
          ) {
            Column {
              Text(
                text = "${summary.pendingCount + summary.failedCount} Records Waiting",
                style = MaterialTheme.typography.titleMedium,
                color = TextPrimary,
              )
              Text(
                text = "Last synced: ${summary.lastSyncedAtLabel}",
                style = MaterialTheme.typography.bodyMedium,
                color = TextMuted,
              )
            }
            Icon(Icons.Filled.CloudSync, contentDescription = null, tint = DarkGreen, modifier = Modifier.size(28.dp))
          }

          Surface(shape = RoundedCornerShape(12.dp), color = MintGreen) {
            Text(
              text = "Your saved records remain safely on this device in SQLite until server confirmation is received.",
              style = MaterialTheme.typography.bodyMedium,
              color = TextPrimary,
              modifier = Modifier.fillMaxWidth().padding(12.dp),
            )
          }

          if (!uiState.lastSyncOutcomeMessage.isNullOrBlank()) {
            Surface(shape = RoundedCornerShape(12.dp), color = SurfaceBg) {
              Text(
                text = uiState.lastSyncOutcomeMessage,
                style = MaterialTheme.typography.labelLarge,
                color = DarkGreen,
                modifier = Modifier.fillMaxWidth().padding(10.dp),
              )
            }
          }
        }
      }

      // 3 Status Summary Cards
      item {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
          SyncMetricBox(summary.pendingCount, "Pending Upload", OnWarningContainer, Modifier.weight(1f))
          SyncMetricBox(summary.syncedCount, "Synced", DarkGreen, Modifier.weight(1f))
          SyncMetricBox(summary.failedCount, "Failed", CriticalRed, Modifier.weight(1f))
        }
      }

      // Sync Now & Retry Failed
      item {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
          Button(
            onClick = onSyncNow,
            enabled = !uiState.isSyncing,
            modifier = Modifier.weight(1f).height(48.dp),
            shape = RoundedCornerShape(14.dp),
            colors = ButtonDefaults.buttonColors(containerColor = PrimaryGreen),
          ) {
            if (uiState.isSyncing) {
              CircularProgressIndicator(modifier = Modifier.size(18.dp), color = WhiteSurface, strokeWidth = 2.dp)
            } else {
              Icon(Icons.Filled.Sync, contentDescription = null, modifier = Modifier.size(18.dp))
            }
            Spacer(Modifier.width(6.dp))
            Text(strings.syncNow)
          }

          BigSecondaryButton(
            text = strings.retryFailed,
            leadingIcon = Icons.Filled.Refresh,
            onClick = {
              val firstFailed = summary.activities.firstOrNull { it.status == SyncStatus.SYNC_FAILED }
              if (firstFailed != null) onInspectActivity(firstFailed.recordId)
              else onSyncNow()
            },
            modifier = Modifier.weight(1f),
          )
        }
      }

      // Sync Activity Timeline
      item {
        Text("Sync Activity", style = MaterialTheme.typography.headlineSmall, color = TextPrimary)
      }
      items(summary.activities, key = { it.id }) { activity ->
        SwasthCard(
          borderColor = if (activity.status == SyncStatus.SYNC_FAILED) CriticalRed else BorderOutline,
          onClick = { onInspectActivity(activity.recordId) },
        ) {
          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
          ) {
            Column(modifier = Modifier.weight(1f)) {
              Text(activity.title, style = MaterialTheme.typography.titleMedium, color = TextPrimary)
              Text("${activity.timestampLabel} • ${activity.subtitle}", style = MaterialTheme.typography.bodyMedium, color = TextMuted)
            }
            SyncPill(status = activity.status)
          }
        }
      }
    }
  }
}

@Composable
private fun SyncMetricBox(
  count: Int,
  label: String,
  color: androidx.compose.ui.graphics.Color,
  modifier: Modifier = Modifier,
) {
  SwasthCard(modifier = modifier, contentPadding = PaddingValues(12.dp)) {
    Column(
      modifier = Modifier.fillMaxWidth(),
      horizontalAlignment = Alignment.CenterHorizontally,
      verticalArrangement = Arrangement.spacedBy(2.dp),
    ) {
      Text(count.toString(), style = TabularHeadlineStyle, color = color)
      Text(label, style = MaterialTheme.typography.labelMedium, color = TextMuted)
    }
  }
}

@Composable
fun SyncErrorRetryScreen(
  recordId: String,
  uiState: SwasthUiState,
  strings: AppStrings,
  onBack: () -> Unit,
  onRetryNow: (String) -> Unit,
  onKeepPending: (String) -> Unit,
) {
  val item: SyncActivityItem? = uiState.syncSummary.activities.firstOrNull { it.recordId == recordId }
  val nextBackoffSec = (SyncBatchPlanner.computeBackoffMs((item?.attemptCount ?: 0) + 1) / 1000L)

  Column(modifier = Modifier.fillMaxSize().background(SurfaceBg)) {
    ScreenTopBar(
      title = strings.syncIssueTitle,
      onBack = onBack,
      trailing = {
        Surface(shape = RoundedCornerShape(999.dp), color = WarningContainer) {
          Text(
            text = "Pending Upload",
            style = MaterialTheme.typography.labelMedium,
            color = OnWarningContainer,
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
      Surface(
        shape = RoundedCornerShape(22.dp),
        color = CriticalContainer,
        border = BorderStroke(2.dp, CriticalRed),
      ) {
        Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
          Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Icon(Icons.Filled.Warning, contentDescription = null, tint = CriticalRed)
            Text("Sync Failed • Saved Locally", style = MaterialTheme.typography.titleMedium, color = OnCriticalContainer)
          }
          Text(
            text = item?.title ?: "Queued Local Record",
            style = MaterialTheme.typography.headlineSmall,
            color = TextPrimary,
          )
          Text(
            text = "Record ID: $recordId (${item?.recordType ?: "RECORD"})",
            style = MonoTextStyle,
            color = TextMuted,
          )
          Text(
            text = item?.errorMessage ?: "Server did not acknowledge batch upload before network interrupted.",
            style = MaterialTheme.typography.bodyMedium,
            color = OnCriticalContainer,
          )
          Text(
            text = "Attempts: ${item?.attemptCount ?: 1} • Backoff interval: ${nextBackoffSec}s",
            style = MaterialTheme.typography.labelMedium,
            color = TextMuted,
          )
        }
      }

      SwasthCard(containerColor = MintGreen, borderColor = PrimaryGreen) {
        Text("No Data Lost", style = MaterialTheme.typography.titleMedium, color = DarkGreen)
        Text(
          text = "Your offline patient and visit records are safely stored in local SQLite with client UUIDs. Retrying is idempotent and will never create duplicate rows.",
          style = MaterialTheme.typography.bodyMedium,
          color = TextPrimary,
        )
      }

      BigPrimaryButton(
        text = strings.retryUploadNow,
        leadingIcon = Icons.Filled.Refresh,
        onClick = { onRetryNow(recordId); onBack() },
      )

      BigSecondaryButton(
        text = strings.keepPendingQueue,
        onClick = { onKeepPending(recordId); onBack() },
      )
    }
  }
}

@Composable
fun AlertsInboxScreen(
  uiState: SwasthUiState,
  strings: AppStrings,
  onMarkRead: (String) -> Unit,
  onOpenPatient: (String) -> Unit,
) {
  var selectedTab by remember { mutableStateOf("ALL") }
  val isHi = uiState.auth.language == AppLanguage.HI

  val doctorCount = uiState.advisories.count { it.type == AdvisoryType.DOCTOR_ADVICE }
  val supervisorCount = uiState.advisories.count { it.type == AdvisoryType.SUPERVISOR_ADVISORY }
  val filtered =
    when (selectedTab) {
      "DOCTOR" -> uiState.advisories.filter { it.type == AdvisoryType.DOCTOR_ADVICE }
      "SUPERVISOR" -> uiState.advisories.filter { it.type == AdvisoryType.SUPERVISOR_ADVISORY }
      else -> uiState.advisories
    }

  Column(modifier = Modifier.fillMaxSize().background(SurfaceBg)) {
    ScreenTopBar(
      title = strings.alertsAdvisoriesTitle,
      trailing = {
        Surface(shape = RoundedCornerShape(999.dp), color = MintGreen) {
          Text(
            text = "Stored Offline",
            style = MaterialTheme.typography.labelMedium,
            color = DarkGreen,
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
        top = 12.dp,
        bottom = SwasthSpacing.BottomNavClearance,
      ),
      verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
      item {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
          SelectableChip("All (${uiState.advisories.size})", selectedTab == "ALL", { selectedTab = "ALL" }, Modifier.weight(1f))
          SelectableChip("Doctor ($doctorCount)", selectedTab == "DOCTOR", { selectedTab = "DOCTOR" }, Modifier.weight(1.2f))
          SelectableChip("Supervisor ($supervisorCount)", selectedTab == "SUPERVISOR", { selectedTab = "SUPERVISOR" }, Modifier.weight(1.3f))
        }
      }

      items(filtered, key = { it.id }) { adv ->
        SwasthCard(
          borderColor = if (!adv.isRead) PrimaryGreen else BorderOutline,
        ) {
          Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Surface(
              shape = RoundedCornerShape(999.dp),
              color = if (adv.type == AdvisoryType.DOCTOR_ADVICE) MintGreen else WarningContainer,
            ) {
              Text(
                text = if (adv.type == AdvisoryType.DOCTOR_ADVICE) "Doctor Advice" else "Supervisor Advisory",
                color = if (adv.type == AdvisoryType.DOCTOR_ADVICE) DarkGreen else OnWarningContainer,
                style = MaterialTheme.typography.labelMedium,
                modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
              )
            }
            if (adv.isHighPriority) {
              Surface(shape = RoundedCornerShape(999.dp), color = CriticalContainer) {
                Text(
                  text = "High Priority",
                  color = OnCriticalContainer,
                  style = MaterialTheme.typography.labelMedium,
                  modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp),
                )
              }
            }
          }

          Text(if (isHi) adv.titleHi else adv.title, style = MaterialTheme.typography.titleMedium, color = TextPrimary)
          Text(if (isHi) adv.messageHi else adv.message, style = MaterialTheme.typography.bodyMedium, color = TextPrimary)
          Text("${adv.authorName} • ${adv.villageName}", style = MaterialTheme.typography.bodyMedium, color = TextMuted)

          HorizontalDivider(color = BorderOutline)
          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
          ) {
            if (!adv.isRead) {
              TextButton(onClick = { onMarkRead(adv.id) }) {
                Text("Mark as Read", color = DarkGreen, style = MaterialTheme.typography.labelLarge)
              }
            } else {
              Text("Read", style = MaterialTheme.typography.bodyMedium, color = TextMuted)
            }
            if (adv.patientId != null) {
              TextButton(onClick = { onOpenPatient(adv.patientId) }) {
                Text("View Details", color = PrimaryGreen, style = MaterialTheme.typography.labelLarge)
              }
            }
          }
        }
      }
    }
  }
}

@Composable
fun FollowUpRemindersScreen(
  uiState: SwasthUiState,
  strings: AppStrings,
  onBack: () -> Unit,
  onStartVisit: (String) -> Unit,
  onOpenPatient: (String) -> Unit,
) {
  val overdue = uiState.followUps.filter { it.bucket == FollowUpBucket.OVERDUE }
  val dueToday = uiState.followUps.filter { it.bucket == FollowUpBucket.DUE_TODAY }
  val upcoming = uiState.followUps.filter { it.bucket == FollowUpBucket.UPCOMING }

  Column(modifier = Modifier.fillMaxSize().background(SurfaceBg)) {
    ScreenTopBar(
      title = strings.followUpRemindersTitle,
      onBack = onBack,
      trailing = {
        Surface(shape = RoundedCornerShape(999.dp), color = MintGreen) {
          Row(
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp),
          ) {
            Icon(Icons.Filled.NotificationsActive, contentDescription = null, tint = DarkGreen, modifier = Modifier.size(14.dp))
            Text("Local Alerts", style = MaterialTheme.typography.labelMedium, color = DarkGreen)
          }
        }
      },
    )

    LazyColumn(
      modifier = Modifier.fillMaxSize(),
      contentPadding = PaddingValues(16.dp),
      verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
      if (overdue.isNotEmpty()) {
        item {
          Text("Overdue (${overdue.size})", style = MaterialTheme.typography.labelLarge, color = OnCriticalContainer)
        }
        items(overdue, key = { "od-${it.patient.id}" }) { item ->
          FollowUpCard(item, uiState, CriticalRed, onOpenPatient, onStartVisit)
        }
      }

      if (dueToday.isNotEmpty()) {
        item {
          Text("Due Today (${dueToday.size})", style = MaterialTheme.typography.labelLarge, color = TextPrimary)
        }
        items(dueToday, key = { "dt-${it.patient.id}" }) { item ->
          FollowUpCard(item, uiState, BorderOutline, onOpenPatient, onStartVisit)
        }
      }

      if (upcoming.isNotEmpty()) {
        item {
          Text("Upcoming (${upcoming.size})", style = MaterialTheme.typography.labelLarge, color = TextMuted)
        }
        items(upcoming, key = { "up-${it.patient.id}" }) { item ->
          SwasthCard(onClick = { onOpenPatient(item.patient.id) }) {
            Row(
              modifier = Modifier.fillMaxWidth(),
              horizontalArrangement = Arrangement.SpaceBetween,
              verticalAlignment = Alignment.CenterVertically,
            ) {
              Column(modifier = Modifier.weight(1f)) {
                Text("${item.patient.fullName} • ${item.patient.ageYears}${item.patient.gender.code}", style = MaterialTheme.typography.titleMedium)
                Text("Due: ${item.dueLabel} • ${item.reason}", style = MaterialTheme.typography.bodyMedium, color = TextMuted)
              }
              RiskBadge(riskLevel = item.patient.riskLevel, language = uiState.auth.language)
            }
          }
        }
      }
    }
  }
}

@Composable
private fun FollowUpCard(
  item: com.swasthsetu.asha.data.model.FollowUpItem,
  uiState: SwasthUiState,
  borderColor: androidx.compose.ui.graphics.Color,
  onOpenPatient: (String) -> Unit,
  onStartVisit: (String) -> Unit,
) {
  SwasthCard(borderColor = borderColor, onClick = { onOpenPatient(item.patient.id) }) {
    Row(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.SpaceBetween,
      verticalAlignment = Alignment.Top,
    ) {
      Column(modifier = Modifier.weight(1f)) {
        Text("${item.patient.fullName} • ${item.patient.ageYears}${item.patient.gender.code}", style = MaterialTheme.typography.titleMedium)
        Text("Due: ${item.dueLabel}", style = MaterialTheme.typography.bodyMedium, color = TextMuted)
      }
      RiskBadge(riskLevel = item.patient.riskLevel, language = uiState.auth.language)
    }
    Text("Reason: ${item.reason}", style = MaterialTheme.typography.bodyMedium, color = TextPrimary)
    BigPrimaryButton(text = "Start Visit", onClick = { onStartVisit(item.patient.id) })
  }
}

@Composable
fun MyPerformanceScreen(
  uiState: SwasthUiState,
  strings: AppStrings,
  onBack: () -> Unit,
) {
  val perf = uiState.performance
  val maxDaily = (perf.dailyCounts.maxOfOrNull { it.count } ?: 1).coerceAtLeast(1)

  Column(modifier = Modifier.fillMaxSize().background(SurfaceBg)) {
    ScreenTopBar(
      title = strings.myWorkSummaryTitle,
      onBack = onBack,
      trailing = {
        Surface(shape = RoundedCornerShape(999.dp), color = MintGreen) {
          Text(
            text = "This Week",
            style = MaterialTheme.typography.labelMedium,
            color = DarkGreen,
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
      Surface(shape = RoundedCornerShape(20.dp), color = MintGreen) {
        Row(
          modifier = Modifier.fillMaxWidth().padding(16.dp),
          verticalAlignment = Alignment.CenterVertically,
          horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
          Box(
            modifier = Modifier.size(44.dp).clip(CircleShape).background(PrimaryGreen),
            contentAlignment = Alignment.Center,
          ) {
            Icon(Icons.Filled.VolunteerActivism, contentDescription = null, tint = WhiteSurface)
          }
          Column {
            Text("Steady care in ${uiState.dashboard.user.villageName}", style = MaterialTheme.typography.titleMedium, color = TextPrimary)
            Text("${perf.householdsScreened} families reached offline & online. Thank you!", style = MaterialTheme.typography.bodyMedium, color = DarkGreen)
          }
        }
      }

      Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        PerfTile(perf.visitsThisWeek.toString(), "Visits recorded", DarkGreen, Modifier.weight(1f))
        PerfTile(perf.householdsScreened.toString(), "Households", TextPrimary, Modifier.weight(1f))
      }
      Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        PerfTile("${perf.coveragePercent}%", "Coverage", TextPrimary, Modifier.weight(1f))
        PerfTile("${perf.followUpsCompleted} / ${perf.followUpsTotal}", "Follow-ups", TextPrimary, Modifier.weight(1f))
      }

      SwasthCard {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
          Text("Daily Visits", style = MaterialTheme.typography.titleMedium, color = TextPrimary)
          Text("Last 7 days", style = MaterialTheme.typography.bodyMedium, color = TextMuted)
        }
        Row(
          modifier = Modifier.fillMaxWidth().height(120.dp).padding(top = 8.dp),
          horizontalArrangement = Arrangement.spacedBy(8.dp),
          verticalAlignment = Alignment.Bottom,
        ) {
          perf.dailyCounts.forEach { d ->
            val ratio = (d.count.toFloat() / maxDaily.toFloat()).coerceIn(0.15f, 1f)
            Column(
              modifier = Modifier.weight(1f),
              horizontalAlignment = Alignment.CenterHorizontally,
              verticalArrangement = Arrangement.Bottom,
            ) {
              Box(
                modifier = Modifier
                  .fillMaxWidth()
                  .height((84 * ratio).dp)
                  .clip(RoundedCornerShape(topStart = 8.dp, topEnd = 8.dp))
                  .background(if (d.count > 0) PrimaryGreen else SurfaceMuted),
              )
              Spacer(Modifier.height(4.dp))
              Text(d.dayShortLabel, style = MaterialTheme.typography.labelMedium, color = TextMuted)
            }
          }
        }
      }
    }
  }
}

@Composable
private fun PerfTile(value: String, label: String, color: androidx.compose.ui.graphics.Color, modifier: Modifier = Modifier) {
  SwasthCard(modifier = modifier, contentPadding = PaddingValues(14.dp)) {
    Text(value, style = TabularHeadlineStyle, color = color)
    Text(label, style = MaterialTheme.typography.bodyMedium, color = TextMuted)
  }
}

@Composable
fun ProfileSettingsScreen(
  uiState: SwasthUiState,
  strings: AppStrings,
  onLanguageSelect: (AppLanguage) -> Unit,
  onUpdatePin: (String) -> Boolean,
  onToggleVoiceInput: (Boolean) -> Unit,
  onOpenSyncStatus: () -> Unit,
  onOpenPerformance: () -> Unit,
  onSaveSyncConfig: (DataSourceMode, String, Boolean) -> Unit,
  onLogout: () -> Unit,
) {
  val user = uiState.dashboard.user
  var showPinDialog by remember { mutableStateOf(false) }
  var showBackendDialog by remember { mutableStateOf(false) }
  var showInfoDialogTitle by remember { mutableStateOf<String?>(null) }

  var newPinDraft by remember { mutableStateOf("") }
  var pinErr by remember { mutableStateOf<String?>(null) }

  var modeDraft by remember(uiState.auth.dataSourceMode) { mutableStateOf(uiState.auth.dataSourceMode) }
  var urlDraft by remember(uiState.auth.syncApiUrl) { mutableStateOf(uiState.auth.syncApiUrl) }
  var simFailureDraft by remember(uiState.auth.simulateSyncFailure) { mutableStateOf(uiState.auth.simulateSyncFailure) }

  Column(modifier = Modifier.fillMaxSize().background(SurfaceBg)) {
    // Profile Header Card matching App_Design/18._profile_settings
    Surface(color = WhiteSurface, border = BorderStroke(1.dp, BorderOutline)) {
      Row(
        modifier = Modifier
          .fillMaxWidth()
          .statusBarsPadding()
          .padding(horizontal = 16.dp, vertical = 14.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp),
      ) {
        Image(
          painter = painterResource(id = R.drawable.avatar_asha_meena),
          contentDescription = user.fullName,
          contentScale = ContentScale.Crop,
          modifier = Modifier
            .size(56.dp)
            .clip(CircleShape)
            .border(2.dp, PrimaryGreen, CircleShape),
        )
        Column(modifier = Modifier.weight(1f)) {
          Text(user.fullName, style = MaterialTheme.typography.headlineSmall, color = TextPrimary)
          Text("${user.role} Worker • ${user.villageName}", style = MaterialTheme.typography.bodyMedium, color = TextMuted)
          Text(user.phcName, style = MonoTextStyle, color = DarkGreen)
        }
      }
    }

    LazyColumn(
      modifier = Modifier.fillMaxSize(),
      contentPadding = PaddingValues(
        start = 16.dp,
        end = 16.dp,
        top = 14.dp,
        bottom = SwasthSpacing.BottomNavClearance,
      ),
      verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
      item {
        SwasthCard(contentPadding = PaddingValues(0.dp)) {
          Row(
            modifier = Modifier.fillMaxWidth().padding(16.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
          ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
              Icon(Icons.Filled.Translate, contentDescription = null, tint = DarkGreen)
              Column {
                Text("App Language", style = MaterialTheme.typography.titleMedium)
                Text("English / हिंदी", style = MaterialTheme.typography.bodyMedium, color = TextMuted)
              }
            }
            LanguageTogglePill(current = uiState.auth.language, onSelect = onLanguageSelect)
          }

          HorizontalDivider(color = BorderOutline)

          Row(
            modifier = Modifier.fillMaxWidth().clickable { showPinDialog = true }.padding(16.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
          ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
              Icon(Icons.Filled.Pin, contentDescription = null, tint = DarkGreen)
              Column {
                Text("Offline PIN", style = MaterialTheme.typography.titleMedium)
                Text(
                  if (uiState.auth.hasPinConfigured) "4-digit salted hash active" else "Tap to set PIN",
                  style = MaterialTheme.typography.bodyMedium,
                  color = TextMuted,
                )
              }
            }
            Icon(Icons.Filled.ChevronRight, contentDescription = null, tint = TextMuted)
          }

          HorizontalDivider(color = BorderOutline)

          Row(
            modifier = Modifier.fillMaxWidth().padding(16.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
          ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
              Icon(Icons.Filled.Mic, contentDescription = null, tint = DarkGreen)
              Column {
                Text("Voice Input", style = MaterialTheme.typography.titleMedium)
                Text("Hindi & English notes", style = MaterialTheme.typography.bodyMedium, color = TextMuted)
              }
            }
            Switch(
              checked = uiState.auth.voiceInputEnabled,
              onCheckedChange = onToggleVoiceInput,
              colors = SwitchDefaults.colors(checkedThumbColor = WhiteSurface, checkedTrackColor = PrimaryGreen),
            )
          }
        }
      }

      item {
        SwasthCard(contentPadding = PaddingValues(0.dp)) {
          SettingsRow(
            icon = Icons.Filled.BarChart,
            title = strings.myWorkSummaryTitle,
            subtitle = "${uiState.performance.visitsThisWeek} visits recorded • ${uiState.performance.coveragePercent}% coverage",
            onClick = onOpenPerformance,
          )
          HorizontalDivider(color = BorderOutline)
          SettingsRow(
            icon = Icons.Filled.Sync,
            title = "Sync Queue & Status",
            subtitle = "${uiState.syncSummary.pendingCount + uiState.syncSummary.failedCount} records stored locally",
            onClick = onOpenSyncStatus,
          )
          HorizontalDivider(color = BorderOutline)
          SettingsRow(
            icon = Icons.Filled.CloudOff,
            title = "Backend & Sync Endpoint",
            subtitle = "${uiState.auth.dataSourceMode.name} • ${uiState.auth.syncApiUrl}",
            onClick = { showBackendDialog = true },
          )
          HorizontalDivider(color = BorderOutline)
          SettingsRow(
            icon = Icons.Filled.Security,
            title = "Privacy & Security",
            subtitle = "On-device risk rules v${uiState.allVisits.firstOrNull()?.ruleVersion ?: "1.0.0"} • Hashed PIN",
            onClick = { showInfoDialogTitle = "Privacy & Security" },
          )
          HorizontalDivider(color = BorderOutline)
          SettingsRow(
            icon = Icons.AutoMirrored.Filled.Help,
            title = "Help & Support",
            subtitle = "${user.phcName} • ${user.phcPhone}",
            onClick = { showInfoDialogTitle = "Help & Support" },
          )
        }
      }

      item {
        Surface(
          modifier = Modifier.fillMaxWidth().clickable(onClick = onLogout),
          shape = RoundedCornerShape(16.dp),
          color = CriticalContainer,
        ) {
          Row(
            modifier = Modifier.padding(14.dp),
            horizontalArrangement = Arrangement.Center,
            verticalAlignment = Alignment.CenterVertically,
          ) {
            Icon(Icons.AutoMirrored.Filled.Logout, contentDescription = null, tint = OnCriticalContainer)
            Spacer(Modifier.width(8.dp))
            Text(strings.logoutLabel, style = MaterialTheme.typography.labelLarge, color = OnCriticalContainer)
          }
        }
      }

      item {
        Text(
          text = "SwasthSetu v1.0 • Offline SQLite Storage: ${uiState.localStorageLabel} used",
          style = MaterialTheme.typography.bodyMedium,
          color = TextMuted,
          modifier = Modifier.fillMaxWidth(),
        )
      }
    }
  }

  if (showPinDialog) {
    AlertDialog(
      onDismissRequest = { showPinDialog = false },
      containerColor = WhiteSurface,
      title = { Text("Update 4-Digit Offline PIN") },
      text = {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
          OutlinedTextField(
            value = newPinDraft,
            onValueChange = { raw -> newPinDraft = raw.filter { it.isDigit() }.take(4); pinErr = null },
            label = { Text("New 4-digit PIN") },
            singleLine = true,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
            visualTransformation = PasswordVisualTransformation(),
          )
          if (pinErr != null) Text(pinErr!!, color = CriticalRed)
        }
      },
      dismissButton = {
        TextButton(onClick = { showPinDialog = false }) { Text("Cancel") }
      },
      confirmButton = {
        TextButton(onClick = {
          if (onUpdatePin(newPinDraft)) {
            newPinDraft = ""
            showPinDialog = false
          } else {
            pinErr = "Enter exactly 4 numeric digits."
          }
        }) {
          Text("Save PIN", color = PrimaryGreen)
        }
      },
    )
  }

  if (showBackendDialog) {
    AlertDialog(
      onDismissRequest = { showBackendDialog = false },
      containerColor = WhiteSurface,
      title = { Text("Sync Backend Configuration") },
      text = {
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
          Text("Switch between offline Mock mode and live Node.js `sync-api` when backend is running:", style = MaterialTheme.typography.bodyMedium)
          Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            SelectableChip("Mock Mode", modeDraft == DataSourceMode.MOCK, { modeDraft = DataSourceMode.MOCK }, Modifier.weight(1f))
            SelectableChip("Live API", modeDraft == DataSourceMode.API, { modeDraft = DataSourceMode.API }, Modifier.weight(1f))
          }
          OutlinedTextField(
            value = urlDraft,
            onValueChange = { urlDraft = it },
            label = { Text("sync-api Base URL") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
          )
          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
          ) {
            Text("Simulate 1 Upload Failure", style = MaterialTheme.typography.bodyMedium)
            Switch(checked = simFailureDraft, onCheckedChange = { simFailureDraft = it })
          }
        }
      },
      dismissButton = {
        TextButton(onClick = { showBackendDialog = false }) { Text("Cancel") }
      },
      confirmButton = {
        TextButton(onClick = {
          onSaveSyncConfig(modeDraft, urlDraft, simFailureDraft)
          showBackendDialog = false
        }) {
          Text("Save", color = PrimaryGreen)
        }
      },
    )
  }

  if (showInfoDialogTitle != null) {
    AlertDialog(
      onDismissRequest = { showInfoDialogTitle = null },
      containerColor = WhiteSurface,
      title = { Text(showInfoDialogTitle!!) },
      text = {
        Text(
          if (showInfoDialogTitle == "Privacy & Security") {
            "• 4-digit PINs are stored exclusively as salted PBKDF2 hashes.\n• Health records use client UUIDs in local SQLite and never sync to cloud AI directly.\n• Synthetic demo records are active until connected to a verified PHC server."
          } else {
            "PHC Support Desk: ${user.phcName}\nPhone: ${user.phcPhone}\nFor sync troubleshooting, inspect individual records from Sync Status."
          },
          style = MaterialTheme.typography.bodyMedium,
        )
      },
      confirmButton = {
        TextButton(onClick = { showInfoDialogTitle = null }) { Text("Close", color = PrimaryGreen) }
      },
    )
  }
}

@Composable
private fun SettingsRow(
  icon: androidx.compose.ui.graphics.vector.ImageVector,
  title: String,
  subtitle: String,
  onClick: () -> Unit,
) {
  Row(
    modifier = Modifier.fillMaxWidth().clickable(onClick = onClick).padding(16.dp),
    horizontalArrangement = Arrangement.SpaceBetween,
    verticalAlignment = Alignment.CenterVertically,
  ) {
    Row(
      modifier = Modifier.weight(1f),
      verticalAlignment = Alignment.CenterVertically,
      horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
      Icon(icon, contentDescription = null, tint = DarkGreen)
      Column {
        Text(title, style = MaterialTheme.typography.titleMedium, color = TextPrimary)
        Text(subtitle, style = MaterialTheme.typography.bodyMedium, color = TextMuted)
      }
    }
    Icon(Icons.Filled.ChevronRight, contentDescription = null, tint = TextMuted)
  }
}
