package com.swasthsetu.asha.ui.screens

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.Backspace
import androidx.compose.material.icons.filled.CloudOff
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.VerifiedUser
import androidx.compose.material.icons.filled.Visibility
import androidx.compose.material.icons.filled.VisibilityOff
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.swasthsetu.asha.R
import com.swasthsetu.asha.data.model.AppLanguage
import com.swasthsetu.asha.security.PinSecurityManager
import com.swasthsetu.asha.security.PinVerificationResult
import com.swasthsetu.asha.ui.SwasthUiState
import com.swasthsetu.asha.ui.components.BRAND_SPLASH_TIMELINE_MS
import com.swasthsetu.asha.ui.components.BigPrimaryButton
import com.swasthsetu.asha.ui.components.BigSecondaryButton
import com.swasthsetu.asha.ui.components.LanguageTogglePill
import com.swasthsetu.asha.ui.components.SwasthCard
import com.swasthsetu.asha.ui.components.SwasthyaSetuAnimatedSplashStage
import com.swasthsetu.asha.ui.components.SwasthyaSetuStaticLogoMark
import com.swasthsetu.asha.ui.components.isReducedMotionEnabled
import com.swasthsetu.asha.ui.i18n.AppStrings
import com.swasthsetu.asha.ui.theme.BorderOutline
import com.swasthsetu.asha.ui.theme.CriticalContainer
import com.swasthsetu.asha.ui.theme.CriticalRed
import com.swasthsetu.asha.ui.theme.DarkGreen
import com.swasthsetu.asha.ui.theme.MintGreen
import com.swasthsetu.asha.ui.theme.OnCriticalContainer
import com.swasthsetu.asha.ui.theme.OnWarningContainer
import com.swasthsetu.asha.ui.theme.PrimaryGreen
import com.swasthsetu.asha.ui.theme.SurfaceBg
import com.swasthsetu.asha.ui.theme.TextMuted
import com.swasthsetu.asha.ui.theme.TextPrimary
import com.swasthsetu.asha.ui.theme.TextSecondary
import com.swasthsetu.asha.ui.theme.WarningAmber
import com.swasthsetu.asha.ui.theme.WarningContainer
import com.swasthsetu.asha.ui.theme.WhiteSurface
import kotlinx.coroutines.delay

@Composable
fun SplashScreen(
  strings: AppStrings,
  onSplashComplete: () -> Unit,
) {
  val context = LocalContext.current
  val reducedMotion = remember(context) { isReducedMotionEnabled(context) }
  var hasCompleted by remember { mutableStateOf(false) }
  var elapsedMs by remember {
    mutableFloatStateOf(if (reducedMotion) BRAND_SPLASH_TIMELINE_MS else 0f)
  }
  var exitAlphaTarget by remember { mutableFloatStateOf(1f) }
  val exitAlpha by animateFloatAsState(
    targetValue = exitAlphaTarget,
    animationSpec = tween(durationMillis = 360),
    label = "splashFadeOut",
  )

  fun finishSplash() {
    if (!hasCompleted) {
      hasCompleted = true
      onSplashComplete()
    }
  }

  LaunchedEffect(reducedMotion) {
    if (reducedMotion) {
      elapsedMs = BRAND_SPLASH_TIMELINE_MS
      delay(700L)
      exitAlphaTarget = 0f
      delay(280L)
      finishSplash()
      return@LaunchedEffect
    }

    var lastNanos = 0L
    var cur = 0f
    val playbackSpeed = 1.85f
    while (cur < BRAND_SPLASH_TIMELINE_MS && !hasCompleted) {
      withFrameNanos { now ->
        if (lastNanos != 0L) {
          val dtMs = ((now - lastNanos) / 1_000_000f).coerceIn(0f, 50f)
          cur = (cur + dtMs * playbackSpeed).coerceAtMost(BRAND_SPLASH_TIMELINE_MS)
          elapsedMs = cur
        }
        lastNanos = now
      }
    }
    if (!hasCompleted) {
      delay(480L)
      exitAlphaTarget = 0f
      delay(280L)
      finishSplash()
    }
  }

  Column(
    modifier = Modifier
      .fillMaxSize()
      .alpha(exitAlpha)
      .drawBehind {
        drawRect(
          brush = Brush.radialGradient(
            0.00f to Color(0xFFFDFEFE),
            0.48f to Color(0xFFEBF6F1),
            1.00f to Color(0xFFE4EFEB),
            center = Offset(size.width * 0.5f, size.height * 0.38f),
            radius = maxOf(size.width, size.height) * 0.72f,
          ),
        )
      }
      .statusBarsPadding()
      .navigationBarsPadding()
      .padding(horizontal = 24.dp, vertical = 20.dp),
    horizontalAlignment = Alignment.CenterHorizontally,
  ) {
    Row(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.End,
      verticalAlignment = Alignment.CenterVertically,
    ) {
      Surface(shape = RoundedCornerShape(999.dp), color = MintGreen) {
        Row(
          modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
          verticalAlignment = Alignment.CenterVertically,
          horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
          Icon(
            Icons.Filled.CloudOff,
            contentDescription = null,
            tint = DarkGreen,
            modifier = Modifier.size(16.dp),
          )
          Text(strings.offlineReady, color = TextPrimary, style = MaterialTheme.typography.labelMedium)
        }
      }
    }

    SwasthyaSetuAnimatedSplashStage(
      elapsedMs = elapsedMs,
      subtitle = strings.appSubtitle,
      modifier = Modifier.weight(1f).padding(vertical = 8.dp),
    )
  }
}

@Composable
fun LoginScreen(
  uiState: SwasthUiState,
  strings: AppStrings,
  onLanguageSelect: (AppLanguage) -> Unit,
  onLoginSubmit: (String, String) -> Result<Boolean>,
  onCompletePinSetup: (String) -> Boolean,
  onEnteredApp: () -> Unit,
) {
  var workerId by remember { mutableStateOf("asha.kavita@swasthsetu.demo") }
  var password by remember { mutableStateOf("DemoAsha#2026") }
  var showPassword by remember { mutableStateOf(false) }
  var errorMsg by remember { mutableStateOf<String?>(null) }
  var showForgotDialog by remember { mutableStateOf(false) }

  var pinDraft by remember { mutableStateOf("") }
  var pinError by remember { mutableStateOf<String?>(null) }

  Column(
    modifier = Modifier
      .fillMaxSize()
      .background(SurfaceBg)
      .statusBarsPadding()
      .navigationBarsPadding()
      .verticalScroll(rememberScrollState())
      .padding(horizontal = 16.dp, vertical = 20.dp),
    verticalArrangement = Arrangement.SpaceBetween,
  ) {
    // Top Brand Header + Language Switch
    Row(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.SpaceBetween,
      verticalAlignment = Alignment.CenterVertically,
    ) {
      Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
      ) {
        Surface(
          modifier = Modifier.size(46.dp),
          shape = RoundedCornerShape(13.dp),
          color = WhiteSurface,
          border = BorderStroke(1.dp, BorderOutline),
          shadowElevation = 2.dp,
        ) {
          SwasthyaSetuStaticLogoMark(
            modifier = Modifier
              .fillMaxSize()
              .padding(4.dp),
          )
        }
        Text(
          text = "SwasthSetu",
          style = MaterialTheme.typography.headlineSmall,
          color = TextPrimary,
        )
      }

      LanguageTogglePill(
        current = uiState.auth.language,
        onSelect = onLanguageSelect,
      )
    }

    Spacer(Modifier.height(16.dp))

    SwasthCard {
      Image(
        painter = painterResource(id = R.drawable.illustration_login_hero),
        contentDescription = "ASHA worker visiting rural family",
        contentScale = ContentScale.Crop,
        modifier = Modifier
          .fillMaxWidth()
          .height(185.dp)
          .clip(RoundedCornerShape(16.dp)),
      )

      Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(
          text = strings.welcomeTitle,
          style = MaterialTheme.typography.headlineLarge,
          color = TextPrimary,
        )
        Text(
          text = strings.welcomeSub,
          style = MaterialTheme.typography.bodyMedium,
          color = TextMuted,
        )
      }

      Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text(
          text = strings.workerIdLabel,
          style = MaterialTheme.typography.labelLarge,
          color = TextPrimary,
        )
        OutlinedTextField(
          value = workerId,
          onValueChange = { workerId = it; errorMsg = null },
          singleLine = true,
          leadingIcon = { Icon(Icons.Filled.Person, contentDescription = null, tint = TextSecondary) },
          placeholder = { Text("asha.kavita@swasthsetu.demo") },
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

      Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Text(
          text = strings.passwordLabel,
          style = MaterialTheme.typography.labelLarge,
          color = TextPrimary,
        )
        OutlinedTextField(
          value = password,
          onValueChange = { password = it; errorMsg = null },
          singleLine = true,
          leadingIcon = { Icon(Icons.Filled.Lock, contentDescription = null, tint = TextSecondary) },
          trailingIcon = {
            IconButton(onClick = { showPassword = !showPassword }) {
              Icon(
                if (showPassword) Icons.Filled.VisibilityOff else Icons.Filled.Visibility,
                contentDescription = "Toggle password",
              )
            }
          },
          visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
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

      Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
      ) {
        TextButton(onClick = {
          workerId = "asha.kavita@swasthsetu.demo"
          password = "DemoAsha#2026"
          errorMsg = null
        }) {
          Text("Demo Fill", color = PrimaryGreen, style = MaterialTheme.typography.labelMedium)
        }
        TextButton(onClick = { showForgotDialog = true }) {
          Text(strings.forgotPassword, color = DarkGreen, style = MaterialTheme.typography.labelLarge)
        }
      }

      errorMsg?.let { msg ->
        Surface(shape = RoundedCornerShape(12.dp), color = CriticalContainer) {
          Text(
            text = msg,
            color = OnCriticalContainer,
            style = MaterialTheme.typography.bodyMedium,
            modifier = Modifier.padding(12.dp),
          )
        }
      }

      BigPrimaryButton(
        text = strings.loginButton,
        onClick = {
          val result = onLoginSubmit(workerId, password)
          result.onSuccess { needsPinSetup ->
            if (!needsPinSetup) {
              onEnteredApp()
            }
          }.onFailure { err ->
            errorMsg = err.message
          }
        },
      )
    }

    Spacer(Modifier.height(16.dp))

    Row(
      modifier = Modifier.fillMaxWidth().padding(bottom = 8.dp),
      horizontalArrangement = Arrangement.Center,
      verticalAlignment = Alignment.CenterVertically,
    ) {
      Icon(
        Icons.Filled.VerifiedUser,
        contentDescription = null,
        tint = DarkGreen,
        modifier = Modifier.size(18.dp),
      )
      Spacer(Modifier.width(6.dp))
      Text(
        text = strings.encryptedFooter,
        style = MaterialTheme.typography.bodyMedium,
        color = TextMuted,
      )
    }
  }

  // First-time offline PIN creation modal after initial login
  if (uiState.pendingPinSetupAfterLogin) {
    AlertDialog(
      onDismissRequest = {},
      containerColor = WhiteSurface,
      title = { Text(strings.setupPinTitle, style = MaterialTheme.typography.headlineSmall) },
      text = {
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
          Text(strings.setupPinSub, style = MaterialTheme.typography.bodyMedium, color = TextMuted)
          OutlinedTextField(
            value = pinDraft,
            onValueChange = { raw ->
              val digits = raw.filter { it.isDigit() }.take(4)
              pinDraft = digits
              pinError = null
            },
            label = { Text("4-digit PIN (e.g. 1234)") },
            singleLine = true,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
            visualTransformation = PasswordVisualTransformation(),
            modifier = Modifier.fillMaxWidth(),
          )
          if (pinError != null) {
            Text(pinError!!, color = CriticalRed, style = MaterialTheme.typography.bodyMedium)
          }
        }
      },
      confirmButton = {
        Button(
          onClick = {
            if (onCompletePinSetup(pinDraft)) {
              pinDraft = ""
              onEnteredApp()
            } else {
              pinError = "Please enter exactly 4 numeric digits."
            }
          },
          colors = ButtonDefaults.buttonColors(containerColor = PrimaryGreen),
        ) {
          Text(strings.savePinContinue)
        }
      },
    )
  }

  if (showForgotDialog) {
    AlertDialog(
      onDismissRequest = { showForgotDialog = false },
      containerColor = WhiteSurface,
      title = { Text("PHC Credential Reset") },
      text = {
        Text(
          "Contact PHC Mohanlalganj Block Supervisor to reset your ASHA portal password. For offline demo testing, tap Demo Fill.",
          style = MaterialTheme.typography.bodyMedium,
        )
      },
      confirmButton = {
        TextButton(onClick = { showForgotDialog = false }) { Text("OK", color = PrimaryGreen) }
      },
    )
  }
}

@Composable
fun PinUnlockScreen(
  uiState: SwasthUiState,
  strings: AppStrings,
  onVerifyPin: (String) -> PinVerificationResult,
  onToggleLockWarningPreview: () -> Unit,
  onUnlocked: () -> Unit,
  onReconnectOnline: () -> Unit,
  onResetPinReconnect: () -> Unit,
) {
  var enteredPin by remember { mutableStateOf("") }
  var statusMessage by remember { mutableStateOf<String?>(null) }
  var showForgotPinDialog by remember { mutableStateOf(false) }

  val user = uiState.auth.activeUser ?: uiState.dashboard.user
  val lockState = uiState.auth.lockoutState
  val nowMs = System.currentTimeMillis()
  val isLocked = lockState.lockedUntilEpochMs > nowMs
  val remainingMinutes = if (isLocked) (((lockState.lockedUntilEpochMs - nowMs) / 60_000L) + 1L) else 0L

  val showWarningBanner =
    uiState.previewLockWarningActive || isLocked || lockState.failedAttempts >= 3

  fun submitCurrentPin(pinToTry: String) {
    if (pinToTry.length != PinSecurityManager.PIN_LENGTH) return
    when (val res = onVerifyPin(pinToTry)) {
      is PinVerificationResult.Success -> {
        enteredPin = ""
        statusMessage = null
        onUnlocked()
      }
      is PinVerificationResult.Invalid -> {
        enteredPin = ""
        statusMessage =
          "Incorrect PIN. ${res.failedAttempts} of ${PinSecurityManager.MAX_ATTEMPTS} attempts used."
      }
      is PinVerificationResult.Locked -> {
        enteredPin = ""
        statusMessage =
          "Too many failed attempts. Locked for ${(res.remainingSeconds / 60L).coerceAtLeast(1L)} minutes."
      }
    }
  }

  Column(
    modifier = Modifier
      .fillMaxSize()
      .background(SurfaceBg)
      .statusBarsPadding()
      .navigationBarsPadding()
      .verticalScroll(rememberScrollState())
      .padding(horizontal = 16.dp, vertical = 16.dp),
    verticalArrangement = Arrangement.SpaceBetween,
    horizontalAlignment = Alignment.CenterHorizontally,
  ) {
    // Top Offline Status + Preview Warning button
    Row(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.SpaceBetween,
      verticalAlignment = Alignment.CenterVertically,
    ) {
      Surface(shape = RoundedCornerShape(999.dp), color = WarningContainer) {
        Row(
          modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
          verticalAlignment = Alignment.CenterVertically,
          horizontalArrangement = Arrangement.spacedBy(5.dp),
        ) {
          Icon(
            Icons.Filled.CloudOff,
            contentDescription = null,
            tint = OnWarningContainer,
            modifier = Modifier.size(16.dp),
          )
          Text(strings.offlineMode, color = OnWarningContainer, style = MaterialTheme.typography.labelMedium)
        }
      }

      Surface(
        modifier = Modifier.clickable(onClick = onToggleLockWarningPreview),
        shape = RoundedCornerShape(999.dp),
        color = WhiteSurface,
        border = BorderStroke(1.dp, BorderOutline),
      ) {
        Text(
          text = "Preview Lock Warning",
          style = MaterialTheme.typography.labelMedium,
          color = TextMuted,
          modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
        )
      }
    }

    Spacer(Modifier.height(12.dp))

    // ASHA Avatar & Greeting
    Column(
      horizontalAlignment = Alignment.CenterHorizontally,
      verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
      Image(
        painter = painterResource(id = R.drawable.avatar_asha_meena),
        contentDescription = user.fullName,
        contentScale = ContentScale.Crop,
        modifier = Modifier
          .size(72.dp)
          .clip(CircleShape)
          .border(2.dp, PrimaryGreen, CircleShape),
      )
      Text(
        text = "${user.fullName} • Village ${user.villageName}",
        style = MaterialTheme.typography.titleMedium,
        color = TextPrimary,
      )
      Text(
        text = strings.enterPinTitle,
        style = MaterialTheme.typography.headlineMedium,
        color = TextPrimary,
      )

      if (showWarningBanner) {
        Surface(
          modifier = Modifier.fillMaxWidth().padding(top = 6.dp),
          shape = RoundedCornerShape(16.dp),
          color = if (isLocked) CriticalContainer else WarningContainer,
          border = BorderStroke(1.dp, if (isLocked) CriticalRed else WarningAmber),
        ) {
          Row(
            modifier = Modifier.padding(12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
          ) {
            Icon(
              Icons.Filled.Warning,
              contentDescription = null,
              tint = if (isLocked) CriticalRed else OnWarningContainer,
            )
            Text(
              text =
                if (isLocked) "Device temporarily locked for $remainingMinutes min after 5 wrong PIN attempts."
                else statusMessage ?: "4 of 5 attempts used — 5 wrong PINs will lock this device for 15 minutes.",
              style = MaterialTheme.typography.bodyMedium,
              color = if (isLocked) OnCriticalContainer else OnWarningContainer,
            )
          }
        }
      } else if (statusMessage != null) {
        Text(
          text = statusMessage!!,
          color = CriticalRed,
          style = MaterialTheme.typography.bodyMedium,
        )
      }

      Spacer(Modifier.height(10.dp))

      // 4 PIN Dots
      Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
        repeat(4) { idx ->
          val filled = idx < enteredPin.length
          Box(
            modifier = Modifier
              .size(16.dp)
              .clip(CircleShape)
              .background(if (filled) PrimaryGreen else WhiteSurface)
              .border(2.dp, if (filled) PrimaryGreen else BorderOutline, CircleShape),
          )
        }
      }
    }

    Spacer(Modifier.height(12.dp))

    // Tactile Numeric Keypad Card
    SwasthCard {
      val rows = listOf(
        listOf("1", "2", "3"),
        listOf("4", "5", "6"),
        listOf("7", "8", "9"),
        listOf("CLEAR", "0", "BACK"),
      )

      Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        rows.forEach { row ->
          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
          ) {
            row.forEach { key ->
              Surface(
                modifier = Modifier
                  .weight(1f)
                  .height(56.dp)
                  .clickable(enabled = !isLocked) {
                    when (key) {
                      "CLEAR" -> {
                        enteredPin = ""
                        statusMessage = null
                      }
                      "BACK" -> {
                        if (enteredPin.isNotEmpty()) enteredPin = enteredPin.dropLast(1)
                      }
                      else -> {
                        if (enteredPin.length < 4) {
                          val next = enteredPin + key
                          enteredPin = next
                          if (next.length == 4) submitCurrentPin(next)
                        }
                      }
                    }
                  },
                shape = RoundedCornerShape(16.dp),
                color = SurfaceBg,
                border = BorderStroke(1.dp, BorderOutline),
              ) {
                Box(contentAlignment = Alignment.Center) {
                  when (key) {
                    "CLEAR" -> Text("Clear", style = MaterialTheme.typography.labelLarge, color = TextMuted)
                    "BACK" -> Icon(
                      Icons.AutoMirrored.Filled.Backspace,
                      contentDescription = "Backspace",
                      tint = TextPrimary,
                    )
                    else -> Text(
                      text = key,
                      style = MaterialTheme.typography.headlineMedium,
                      color = TextPrimary,
                      fontWeight = FontWeight.SemiBold,
                    )
                  }
                }
              }
            }
          }
        }
      }

      Spacer(Modifier.height(6.dp))
      BigPrimaryButton(
        text = strings.unlockApp,
        enabled = enteredPin.length == 4 && !isLocked,
        onClick = { submitCurrentPin(enteredPin) },
      )
    }

    Row(
      modifier = Modifier.fillMaxWidth().padding(top = 8.dp),
      horizontalArrangement = Arrangement.SpaceBetween,
    ) {
      TextButton(onClick = { showForgotPinDialog = true }) {
        Text(strings.forgotPin, color = DarkGreen, style = MaterialTheme.typography.labelLarge)
      }
      TextButton(onClick = onReconnectOnline) {
        Text(strings.reconnectOnline, color = TextMuted, style = MaterialTheme.typography.labelLarge)
      }
    }
  }

  if (showForgotPinDialog) {
    AlertDialog(
      onDismissRequest = { showForgotPinDialog = false },
      containerColor = WhiteSurface,
      title = { Text("Reset Offline PIN") },
      text = {
        Text(
          "To protect patient health records on this device, resetting an offline PIN requires signing in online with your PHC credentials.",
          style = MaterialTheme.typography.bodyMedium,
        )
      },
      dismissButton = {
        TextButton(onClick = { showForgotPinDialog = false }) { Text("Cancel") }
      },
      confirmButton = {
        TextButton(onClick = {
          showForgotPinDialog = false
          onResetPinReconnect()
        }) {
          Text(strings.reconnectOnline, color = PrimaryGreen)
        }
      },
    )
  }
}
