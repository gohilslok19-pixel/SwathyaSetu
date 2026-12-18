package com.swasthsetu.asha.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.Assignment
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.CloudDone
import androidx.compose.material.icons.filled.CloudOff
import androidx.compose.material.icons.filled.ErrorOutline
import androidx.compose.material.icons.filled.FamilyRestroom
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.swasthsetu.asha.data.model.AppLanguage
import com.swasthsetu.asha.data.model.RiskLevel
import com.swasthsetu.asha.data.model.SyncStatus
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
import com.swasthsetu.asha.ui.theme.TextSecondary
import com.swasthsetu.asha.ui.theme.WarningAmber
import com.swasthsetu.asha.ui.theme.WarningContainer
import com.swasthsetu.asha.ui.theme.WhiteSurface

enum class BottomTab {
  HOME,
  FAMILIES,
  VISITS,
  ALERTS,
  PROFILE,
}

@Composable
fun SwasthCard(
  modifier: Modifier = Modifier,
  borderColor: Color = BorderOutline,
  containerColor: Color = WhiteSurface,
  onClick: (() -> Unit)? = null,
  contentPadding: PaddingValues = PaddingValues(16.dp),
  content: @Composable ColumnScope.() -> Unit,
) {
  Surface(
    modifier = modifier
      .fillMaxWidth()
      .then(if (onClick != null) Modifier.clickable(onClick = onClick) else Modifier),
    shape = RoundedCornerShape(20.dp),
    color = containerColor,
    border = BorderStroke(1.dp, borderColor),
    shadowElevation = 1.dp,
  ) {
    Column(
      modifier = Modifier.padding(contentPadding),
      verticalArrangement = Arrangement.spacedBy(8.dp),
      content = content,
    )
  }
}

/**
 * Always communicates clinical risk using BOTH color + icon + clear label (never color alone).
 */
@Composable
fun RiskBadge(
  riskLevel: RiskLevel,
  language: AppLanguage = AppLanguage.EN,
  modifier: Modifier = Modifier,
) {
  val (bg, fg, icon, text) =
    when (riskLevel) {
      RiskLevel.CRITICAL ->
        Quadruple(
          CriticalContainer,
          OnCriticalContainer,
          Icons.Filled.ErrorOutline,
          if (language == AppLanguage.HI) "गंभीर जोखिम" else "Critical Risk",
        )
      RiskLevel.WARNING ->
        Quadruple(
          WarningContainer,
          OnWarningContainer,
          Icons.Filled.Warning,
          if (language == AppLanguage.HI) "ध्यान आवश्यक" else "Needs Attention",
        )
      RiskLevel.NORMAL ->
        Quadruple(
          SuccessContainer,
          OnSuccessContainer,
          Icons.Filled.CheckCircle,
          if (language == AppLanguage.HI) "सामान्य" else "Normal",
        )
    }

  Surface(
    modifier = modifier,
    shape = RoundedCornerShape(999.dp),
    color = bg,
  ) {
    Row(
      modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
      verticalAlignment = Alignment.CenterVertically,
      horizontalArrangement = Arrangement.spacedBy(4.dp),
    ) {
      Icon(
        imageVector = icon,
        contentDescription = text,
        tint = fg,
        modifier = Modifier.size(14.dp),
      )
      Text(
        text = text,
        color = fg,
        style = MaterialTheme.typography.labelMedium,
        maxLines = 1,
      )
    }
  }
}

@Composable
fun SyncPill(
  status: SyncStatus,
  modifier: Modifier = Modifier,
) {
  val (bg, fg, icon, label) =
    when (status) {
      SyncStatus.SYNCED -> Quadruple(SuccessContainer, OnSuccessContainer, Icons.Filled.CloudDone, "Synced")
      SyncStatus.SYNC_FAILED -> Quadruple(CriticalContainer, OnCriticalContainer, Icons.Filled.ErrorOutline, "Failed")
      SyncStatus.PENDING_SYNC -> Quadruple(WarningContainer, OnWarningContainer, Icons.Filled.Schedule, "Pending")
      SyncStatus.LOCAL_ONLY -> Quadruple(SurfaceMuted, TextMuted, Icons.Filled.CloudOff, "Local")
    }

  Surface(
    modifier = modifier,
    shape = RoundedCornerShape(999.dp),
    color = bg,
  ) {
    Row(
      modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
      verticalAlignment = Alignment.CenterVertically,
      horizontalArrangement = Arrangement.spacedBy(4.dp),
    ) {
      Icon(icon, contentDescription = label, tint = fg, modifier = Modifier.size(13.dp))
      Text(label, color = fg, style = MaterialTheme.typography.labelMedium, maxLines = 1)
    }
  }
}

@Composable
fun NetworkStatusChip(
  isOnline: Boolean,
  onToggle: () -> Unit,
  strings: AppStrings,
  modifier: Modifier = Modifier,
) {
  val bg = if (isOnline) SuccessContainer else WarningContainer
  val fg = if (isOnline) DarkGreen else OnWarningContainer
  val icon = if (isOnline) Icons.Filled.CloudDone else Icons.Filled.CloudOff
  val label = if (isOnline) strings.onlineMode else strings.offlineMode

  Surface(
    modifier = modifier.clickable(onClick = onToggle),
    shape = RoundedCornerShape(999.dp),
    color = bg,
  ) {
    Row(
      modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
      verticalAlignment = Alignment.CenterVertically,
      horizontalArrangement = Arrangement.spacedBy(5.dp),
    ) {
      Icon(icon, contentDescription = label, tint = fg, modifier = Modifier.size(15.dp))
      Text(label, color = fg, style = MaterialTheme.typography.labelMedium, maxLines = 1)
    }
  }
}

@Composable
fun LanguageTogglePill(
  current: AppLanguage,
  onSelect: (AppLanguage) -> Unit,
  modifier: Modifier = Modifier,
) {
  Surface(
    modifier = modifier,
    shape = RoundedCornerShape(999.dp),
    color = WhiteSurface,
    border = BorderStroke(1.dp, BorderOutline),
  ) {
    Row(modifier = Modifier.padding(3.dp), horizontalArrangement = Arrangement.spacedBy(2.dp)) {
      AppLanguage.entries.forEach { lang ->
        val selected = lang == current
        Box(
          modifier = Modifier
            .clip(RoundedCornerShape(999.dp))
            .background(if (selected) PrimaryGreen else Color.Transparent)
            .clickable { onSelect(lang) }
            .padding(horizontal = 12.dp, vertical = 5.dp),
          contentAlignment = Alignment.Center,
        ) {
          Text(
            text = lang.displayLabel,
            color = if (selected) WhiteSurface else TextMuted,
            style = MaterialTheme.typography.labelMedium,
          )
        }
      }
    }
  }
}

@Composable
fun SelectableChip(
  label: String,
  selected: Boolean,
  onClick: () -> Unit,
  modifier: Modifier = Modifier,
  dangerStyle: Boolean = false,
) {
  val bg =
    when {
      selected && dangerStyle -> CriticalContainer
      selected -> MintGreen
      else -> SurfaceBg
    }
  val border =
    when {
      selected && dangerStyle -> CriticalRed
      selected -> PrimaryGreen
      else -> BorderOutline
    }
  val textColor =
    when {
      selected && dangerStyle -> OnCriticalContainer
      selected -> DarkGreen
      else -> TextPrimary
    }

  Surface(
    modifier = modifier
      .heightIn(min = 44.dp)
      .clickable(onClick = onClick),
    shape = RoundedCornerShape(14.dp),
    color = bg,
    border = BorderStroke(if (selected) 1.5.dp else 1.dp, border),
  ) {
    Box(
      modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
      contentAlignment = Alignment.Center,
    ) {
      Text(
        text = label,
        color = textColor,
        style = MaterialTheme.typography.labelLarge,
        maxLines = 2,
        overflow = TextOverflow.Ellipsis,
      )
    }
  }
}

@Composable
fun BigPrimaryButton(
  text: String,
  onClick: () -> Unit,
  modifier: Modifier = Modifier,
  enabled: Boolean = true,
  containerColor: Color = PrimaryGreen,
  leadingIcon: ImageVector? = null,
) {
  Button(
    onClick = onClick,
    enabled = enabled,
    modifier = modifier
      .fillMaxWidth()
      .heightIn(min = 52.dp),
    shape = RoundedCornerShape(16.dp),
    colors = ButtonDefaults.buttonColors(
      containerColor = containerColor,
      contentColor = WhiteSurface,
    ),
    contentPadding = PaddingValues(horizontal = 18.dp, vertical = 12.dp),
  ) {
    if (leadingIcon != null) {
      Icon(leadingIcon, contentDescription = null, modifier = Modifier.size(20.dp))
      Spacer(Modifier.width(8.dp))
    }
    Text(text = text, style = MaterialTheme.typography.labelLarge)
  }
}

@Composable
fun BigSecondaryButton(
  text: String,
  onClick: () -> Unit,
  modifier: Modifier = Modifier,
  leadingIcon: ImageVector? = null,
) {
  OutlinedButton(
    onClick = onClick,
    modifier = modifier
      .fillMaxWidth()
      .heightIn(min = 48.dp),
    shape = RoundedCornerShape(16.dp),
    border = BorderStroke(1.dp, BorderOutline),
    colors = ButtonDefaults.outlinedButtonColors(
      containerColor = WhiteSurface,
      contentColor = DarkGreen,
    ),
  ) {
    if (leadingIcon != null) {
      Icon(leadingIcon, contentDescription = null, modifier = Modifier.size(18.dp))
      Spacer(Modifier.width(8.dp))
    }
    Text(text = text, style = MaterialTheme.typography.labelLarge)
  }
}

@Composable
fun NumericVitalInput(
  label: String,
  value: String,
  onValueChange: (String) -> Unit,
  unit: String,
  placeholder: String,
  modifier: Modifier = Modifier,
  allowDecimal: Boolean = false,
) {
  Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(6.dp)) {
    Text(
      text = label,
      style = MaterialTheme.typography.labelLarge,
      color = TextPrimary,
      maxLines = 1,
      overflow = TextOverflow.Ellipsis,
    )
    OutlinedTextField(
      value = value,
      onValueChange = { raw ->
        val filtered =
          raw.filter { ch -> ch.isDigit() || (allowDecimal && ch == '.') }
        if (filtered.count { it == '.' } <= 1) onValueChange(filtered)
      },
      singleLine = true,
      placeholder = { Text(placeholder, color = TextSecondary) },
      suffix = { Text(unit, color = TextSecondary, style = MaterialTheme.typography.labelMedium) },
      keyboardOptions = KeyboardOptions(
        keyboardType = if (allowDecimal) KeyboardType.Decimal else KeyboardType.Number,
      ),
      shape = RoundedCornerShape(14.dp),
      colors = OutlinedTextFieldDefaults.colors(
        focusedContainerColor = SurfaceBg,
        unfocusedContainerColor = SurfaceBg,
        focusedBorderColor = PrimaryGreen,
        unfocusedBorderColor = BorderOutline,
      ),
      modifier = Modifier.fillMaxWidth(),
    )
  }
}

@Composable
fun ScreenTopBar(
  title: String,
  onBack: (() -> Unit)? = null,
  trailing: @Composable (() -> Unit)? = null,
) {
  Surface(
    color = WhiteSurface,
    border = BorderStroke(1.dp, BorderOutline),
  ) {
    Row(
      modifier = Modifier
        .fillMaxWidth()
        .statusBarsPadding()
        .padding(horizontal = 16.dp, vertical = 12.dp),
      verticalAlignment = Alignment.CenterVertically,
      horizontalArrangement = Arrangement.SpaceBetween,
    ) {
      Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
        modifier = Modifier.weight(1f),
      ) {
        if (onBack != null) {
          IconButton(
            onClick = onBack,
            modifier = Modifier
              .size(40.dp)
              .clip(CircleShape)
              .background(SurfaceBg),
          ) {
            Icon(
              Icons.AutoMirrored.Filled.ArrowBack,
              contentDescription = "Back",
              tint = TextPrimary,
            )
          }
        }
        Text(
          text = title,
          style = MaterialTheme.typography.headlineSmall,
          color = TextPrimary,
          maxLines = 1,
          overflow = TextOverflow.Ellipsis,
        )
      }
      if (trailing != null) {
        Spacer(Modifier.width(8.dp))
        trailing()
      }
    }
  }
}

@Composable
fun MedicalDisclaimerCard(
  text: String,
  modifier: Modifier = Modifier,
) {
  Surface(
    modifier = modifier.fillMaxWidth(),
    shape = RoundedCornerShape(16.dp),
    color = SurfaceMuted,
    border = BorderStroke(1.dp, BorderOutline),
  ) {
    Row(
      modifier = Modifier.padding(12.dp),
      horizontalArrangement = Arrangement.spacedBy(10.dp),
      verticalAlignment = Alignment.Top,
    ) {
      Icon(
        Icons.Filled.Info,
        contentDescription = null,
        tint = DarkGreen,
        modifier = Modifier.size(18.dp),
      )
      Text(
        text = text,
        style = MaterialTheme.typography.bodyMedium,
        color = TextMuted,
      )
    }
  }
}

@Composable
fun MiniSparkline(
  points: List<Float>,
  lineColor: Color,
  modifier: Modifier = Modifier,
) {
  Canvas(
    modifier = modifier
      .fillMaxWidth()
      .height(34.dp),
  ) {
    if (points.size < 2) {
      val y = size.height / 2f
      drawLine(
        color = lineColor,
        start = Offset(0f, y),
        end = Offset(size.width, y),
        strokeWidth = 4f,
        cap = StrokeCap.Round,
      )
      return@Canvas
    }
    val minV = points.minOrNull() ?: 0f
    val maxV = points.maxOrNull() ?: 1f
    val span = (maxV - minV).coerceAtLeast(1f)
    val path = Path()
    points.forEachIndexed { idx, value ->
      val x = (idx.toFloat() / (points.size - 1)) * size.width
      val normalized = (value - minV) / span
      val y = size.height - (normalized * (size.height - 8f) + 4f)
      if (idx == 0) path.moveTo(x, y) else path.lineTo(x, y)
    }
    drawPath(
      path = path,
      color = lineColor,
      style = Stroke(width = 4.5f, cap = StrokeCap.Round),
    )
  }
}

@Composable
fun SwasthBottomNavHostOverlay(
  selectedTab: BottomTab,
  strings: AppStrings,
  unreadAlertsCount: Int,
  onSelectTab: (BottomTab) -> Unit,
  onNewVisitClick: () -> Unit,
  modifier: Modifier = Modifier,
) {
  Column(
    modifier = modifier
      .fillMaxWidth()
      .navigationBarsPadding()
      .padding(horizontal = 16.dp, vertical = 10.dp),
    horizontalAlignment = Alignment.End,
    verticalArrangement = Arrangement.spacedBy(10.dp),
  ) {
    ExtendedFloatingActionButton(
      onClick = onNewVisitClick,
      containerColor = PrimaryGreen,
      contentColor = WhiteSurface,
      shape = RoundedCornerShape(999.dp),
      icon = { Icon(Icons.Filled.Add, contentDescription = null) },
      text = { Text(strings.newVisitFab, style = MaterialTheme.typography.labelLarge) },
    )

    Surface(
      modifier = Modifier.fillMaxWidth(),
      shape = RoundedCornerShape(24.dp),
      color = WhiteSurface,
      border = BorderStroke(1.dp, BorderOutline),
      shadowElevation = 8.dp,
    ) {
      Row(
        modifier = Modifier
          .fillMaxWidth()
          .padding(horizontal = 6.dp, vertical = 6.dp),
        horizontalArrangement = Arrangement.spacedBy(4.dp),
      ) {
        NavTabButton(
          tab = BottomTab.HOME,
          selected = selectedTab == BottomTab.HOME,
          icon = Icons.Filled.Home,
          label = strings.navHome,
          badgeCount = 0,
          onClick = { onSelectTab(BottomTab.HOME) },
          modifier = Modifier.weight(1f),
        )
        NavTabButton(
          tab = BottomTab.FAMILIES,
          selected = selectedTab == BottomTab.FAMILIES,
          icon = Icons.Filled.FamilyRestroom,
          label = strings.navFamilies,
          badgeCount = 0,
          onClick = { onSelectTab(BottomTab.FAMILIES) },
          modifier = Modifier.weight(1f),
        )
        NavTabButton(
          tab = BottomTab.VISITS,
          selected = selectedTab == BottomTab.VISITS,
          icon = Icons.AutoMirrored.Filled.Assignment,
          label = strings.navVisits,
          badgeCount = 0,
          onClick = { onSelectTab(BottomTab.VISITS) },
          modifier = Modifier.weight(1f),
        )
        NavTabButton(
          tab = BottomTab.ALERTS,
          selected = selectedTab == BottomTab.ALERTS,
          icon = Icons.Filled.Notifications,
          label = strings.navAlerts,
          badgeCount = unreadAlertsCount,
          onClick = { onSelectTab(BottomTab.ALERTS) },
          modifier = Modifier.weight(1f),
        )
        NavTabButton(
          tab = BottomTab.PROFILE,
          selected = selectedTab == BottomTab.PROFILE,
          icon = Icons.Filled.Person,
          label = strings.navProfile,
          badgeCount = 0,
          onClick = { onSelectTab(BottomTab.PROFILE) },
          modifier = Modifier.weight(1f),
        )
      }
    }
  }
}

@Composable
private fun NavTabButton(
  tab: BottomTab,
  selected: Boolean,
  icon: ImageVector,
  label: String,
  badgeCount: Int,
  onClick: () -> Unit,
  modifier: Modifier = Modifier,
) {
  val bg = if (selected) MintGreen else Color.Transparent
  val fg = if (selected) DarkGreen else TextMuted
  Column(
    modifier = modifier
      .clip(RoundedCornerShape(16.dp))
      .background(bg)
      .clickable(onClick = onClick)
      .padding(vertical = 7.dp),
    horizontalAlignment = Alignment.CenterHorizontally,
    verticalArrangement = Arrangement.spacedBy(2.dp),
  ) {
    Box {
      Icon(icon, contentDescription = label, tint = fg, modifier = Modifier.size(21.dp))
      if (badgeCount > 0) {
        Box(
          modifier = Modifier
            .align(Alignment.TopEnd)
            .size(8.dp)
            .clip(CircleShape)
            .background(CriticalRed),
        )
      }
    }
    Text(
      text = label,
      color = fg,
      style = MaterialTheme.typography.labelMedium,
      fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
      maxLines = 1,
      overflow = TextOverflow.Ellipsis,
    )
  }
}

private data class Quadruple<A, B, C, D>(
  val first: A,
  val second: B,
  val third: C,
  val fourth: D,
)
