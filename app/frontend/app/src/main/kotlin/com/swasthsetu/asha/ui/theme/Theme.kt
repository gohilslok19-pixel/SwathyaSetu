package com.swasthsetu.asha.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.dp

private val SwasthLightColorScheme = lightColorScheme(
  primary = PrimaryGreen,
  onPrimary = WhiteSurface,
  primaryContainer = MintGreen,
  onPrimaryContainer = TextPrimary,
  secondary = DarkGreen,
  onSecondary = WhiteSurface,
  secondaryContainer = SurfaceMuted,
  onSecondaryContainer = TextMuted,
  tertiary = WarningAmber,
  onTertiary = TextPrimary,
  tertiaryContainer = WarningContainer,
  onTertiaryContainer = OnWarningContainer,
  error = CriticalRed,
  onError = WhiteSurface,
  errorContainer = CriticalContainer,
  onErrorContainer = OnCriticalContainer,
  background = SurfaceBg,
  onBackground = TextPrimary,
  surface = SurfaceBg,
  onSurface = TextPrimary,
  surfaceVariant = SurfaceMuted,
  onSurfaceVariant = TextMuted,
  outline = BorderOutline,
  outlineVariant = BorderOutline,
)

val SwasthShapes = Shapes(
  extraSmall = RoundedCornerShape(8.dp),
  small = RoundedCornerShape(12.dp),
  medium = RoundedCornerShape(16.dp),
  large = RoundedCornerShape(20.dp),
  extraLarge = RoundedCornerShape(24.dp),
)

object SwasthSpacing {
  val Xs = 4.dp
  val Sm = 8.dp
  val Md = 16.dp
  val Lg = 24.dp
  val Xl = 32.dp
  val BottomNavClearance = 132.dp
}

@Composable
fun SwasthSetuTheme(content: @Composable () -> Unit) {
  MaterialTheme(
    colorScheme = SwasthLightColorScheme,
    typography = SwasthTypography,
    shapes = SwasthShapes,
    content = content,
  )
}
