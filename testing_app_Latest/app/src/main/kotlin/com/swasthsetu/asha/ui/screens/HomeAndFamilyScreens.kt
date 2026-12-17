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
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Campaign
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.EventRepeat
import androidx.compose.material.icons.filled.FamilyRestroom
import androidx.compose.material.icons.filled.HomeWork
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.MedicalServices
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.PersonAdd
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Sync
import androidx.compose.material.icons.filled.Warning
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.swasthsetu.asha.R
import com.swasthsetu.asha.data.model.Gender
import com.swasthsetu.asha.data.model.Household
import com.swasthsetu.asha.data.model.Patient
import com.swasthsetu.asha.data.model.PatientCategory
import com.swasthsetu.asha.data.model.RiskLevel
import com.swasthsetu.asha.ui.SwasthUiState
import com.swasthsetu.asha.ui.components.BigPrimaryButton
import com.swasthsetu.asha.ui.components.NetworkStatusChip
import com.swasthsetu.asha.ui.components.PatientPhotoCaptureCard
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
import com.swasthsetu.asha.ui.theme.OnWarningContainer
import com.swasthsetu.asha.ui.theme.PrimaryGreen
import com.swasthsetu.asha.ui.theme.SurfaceBg
import com.swasthsetu.asha.ui.theme.SurfaceMuted
import com.swasthsetu.asha.ui.theme.SwasthSpacing
import com.swasthsetu.asha.ui.theme.TabularHeadlineStyle
import com.swasthsetu.asha.ui.theme.TextMuted
import com.swasthsetu.asha.ui.theme.TextPrimary
import com.swasthsetu.asha.ui.theme.TextSecondary
import com.swasthsetu.asha.ui.theme.WarningAmber
import com.swasthsetu.asha.ui.theme.WarningContainer
import com.swasthsetu.asha.ui.theme.WhiteSurface
import java.time.LocalDate
import java.time.format.DateTimeFormatter

@Composable
fun HomeDashboardScreen(
  uiState: SwasthUiState,
  strings: AppStrings,
  onToggleOnline: () -> Unit,
  onOpenNotifications: () -> Unit,
  onOpenFollowUps: () -> Unit,
  onOpenHighRiskPatients: () -> Unit,
  onOpenVisitsHistory: () -> Unit,
  onOpenSyncStatus: () -> Unit,
  onOpenPatientProfile: (String) -> Unit,
  onStartVisitForPatient: (String?) -> Unit,
  onAddFamily: () -> Unit,
  onAddMemberDefault: () -> Unit,
  onSearchPatients: () -> Unit,
  onOpenReferrals: () -> Unit,
) {
  val snap = uiState.dashboard
  val todayFormatted = remember {
    LocalDate.now().format(DateTimeFormatter.ofPattern("EEE, dd MMM"))
  }

  Column(
    modifier = Modifier
      .fillMaxSize()
      .background(SurfaceBg),
  ) {
    // Top Welcome Header matching App_Design/4._home_today_dashboard
    Surface(color = WhiteSurface, border = BorderStroke(1.dp, BorderOutline)) {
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
          Image(
            painter = painterResource(id = R.drawable.avatar_asha_meena),
            contentDescription = snap.user.fullName,
            contentScale = ContentScale.Crop,
            modifier = Modifier
              .size(44.dp)
              .clip(CircleShape)
              .border(2.dp, PrimaryGreen, CircleShape),
          )
          Column {
            Text(
              text = "${strings.namasteGreeting}, ${snap.user.fullName.substringBefore(" ")}",
              style = MaterialTheme.typography.titleMedium,
              color = TextPrimary,
            )
            Text(
              text = "${snap.user.villageName} • $todayFormatted",
              style = MaterialTheme.typography.bodyMedium,
              color = TextMuted,
            )
          }
        }

        Row(
          verticalAlignment = Alignment.CenterVertically,
          horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
          NetworkStatusChip(
            isOnline = uiState.isOnline,
            onToggle = onToggleOnline,
            strings = strings,
          )
          Box {
            IconButton(
              onClick = onOpenNotifications,
              modifier = Modifier
                .size(40.dp)
                .clip(CircleShape)
                .background(SurfaceBg),
            ) {
              Icon(Icons.Filled.Notifications, contentDescription = strings.navAlerts, tint = TextPrimary)
            }
            if (snap.unreadAlertsCount > 0) {
              Box(
                modifier = Modifier
                  .align(Alignment.TopEnd)
                  .padding(8.dp)
                  .size(9.dp)
                  .clip(CircleShape)
                  .background(CriticalRed),
              )
            }
          }
        }
      }
    }

    LazyColumn(
      modifier = Modifier.fillMaxSize(),
      contentPadding = PaddingValues(
        start = 16.dp,
        end = 16.dp,
        top = 16.dp,
        bottom = SwasthSpacing.BottomNavClearance,
      ),
      verticalArrangement = Arrangement.spacedBy(20.dp),
    ) {
      // 2x2 Summary KPI Grid
      item {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
          ) {
            KpiStatTile(
              count = snap.todaysFollowUpsCount.toString(),
              label = strings.todaysFollowUps,
              icon = Icons.Filled.EventRepeat,
              containerColor = MintGreen,
              contentColor = DarkGreen,
              onClick = onOpenFollowUps,
              modifier = Modifier.weight(1f),
            )
            KpiStatTile(
              count = snap.highRiskCount.toString(),
              label = strings.highRiskPatients,
              icon = Icons.Filled.Warning,
              containerColor = CriticalContainer,
              contentColor = CriticalRed,
              onClick = onOpenHighRiskPatients,
              modifier = Modifier.weight(1f),
            )
          }
          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
          ) {
            KpiStatTile(
              count = snap.visitsCompletedCount.toString(),
              label = strings.visitsCompleted,
              icon = Icons.Filled.MedicalServices,
              containerColor = MintGreen,
              contentColor = DarkGreen,
              onClick = onOpenVisitsHistory,
              modifier = Modifier.weight(1f),
            )
            KpiStatTile(
              count = snap.pendingSyncCount.toString(),
              label = strings.pendingSync,
              icon = Icons.Filled.Sync,
              containerColor = WarningContainer,
              contentColor = OnWarningContainer,
              onClick = onOpenSyncStatus,
              modifier = Modifier.weight(1f),
            )
          }
        }
      }

      // Needs Attention Today
      item {
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
          ) {
            Text(
              text = strings.needsAttentionToday,
              style = MaterialTheme.typography.headlineSmall,
              color = TextPrimary,
            )
            Text(
              text = "See all",
              style = MaterialTheme.typography.labelLarge,
              color = DarkGreen,
              modifier = Modifier.clickable(onClick = onOpenHighRiskPatients),
            )
          }

          snap.attentionPatients.forEach { patient ->
            val border = if (patient.riskLevel == RiskLevel.CRITICAL) CriticalRed else BorderOutline
            val ageGender = "${patient.ageYears}${patient.gender.code}"
            SwasthCard(
              borderColor = border,
              onClick = { onOpenPatientProfile(patient.id) },
            ) {
              Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top,
              ) {
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                  Text(
                    text = "${patient.fullName} • $ageGender",
                    style = MaterialTheme.typography.titleMedium,
                    color = TextPrimary,
                  )
                  Text(
                    text = "${patient.houseNumber}, ${patient.villageName}",
                    style = MaterialTheme.typography.bodyMedium,
                    color = TextMuted,
                  )
                }
                RiskBadge(riskLevel = patient.riskLevel, language = uiState.auth.language)
              }

              Text(
                text = patient.latestReason ?: "Follow-up screening recommended",
                style = MaterialTheme.typography.bodyMedium,
                color = TextPrimary,
              )

              Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
              ) {
                SyncPill(status = patient.syncStatus)
                Surface(
                  modifier = Modifier.clickable { onStartVisitForPatient(patient.id) },
                  shape = RoundedCornerShape(12.dp),
                  color = if (patient.riskLevel == RiskLevel.CRITICAL) PrimaryGreen else MintGreen,
                ) {
                  Text(
                    text = strings.startVisit,
                    color = if (patient.riskLevel == RiskLevel.CRITICAL) WhiteSurface else DarkGreen,
                    style = MaterialTheme.typography.labelLarge,
                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 9.dp),
                  )
                }
              }
            }
            Spacer(Modifier.height(2.dp))
          }
        }
      }

      // 2x3 Quick Actions
      item {
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
          Text(
            text = strings.quickActions,
            style = MaterialTheme.typography.headlineSmall,
            color = TextPrimary,
          )
          val actions = listOf(
            Triple(strings.addFamily, Icons.Filled.HomeWork, onAddFamily),
            Triple(strings.registerPatient, Icons.Filled.PersonAdd, onAddMemberDefault),
            Triple(strings.startHealthVisit, Icons.Filled.MedicalServices, { onStartVisitForPatient(null) }),
            Triple(strings.searchPatient, Icons.Filled.Search, onSearchPatients),
            Triple(strings.viewReferrals, Icons.Filled.Warning, onOpenReferrals),
            Triple(strings.syncRecords, Icons.Filled.Sync, onOpenSyncStatus),
          )
          Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            actions.chunked(3).forEach { rowItems ->
              Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
              ) {
                rowItems.forEach { (label, icon, onClick) ->
                  SwasthCard(
                    modifier = Modifier.weight(1f),
                    contentPadding = PaddingValues(12.dp),
                    onClick = onClick,
                  ) {
                    Column(
                      modifier = Modifier.fillMaxWidth(),
                      horizontalAlignment = Alignment.CenterHorizontally,
                      verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                      Box(
                        modifier = Modifier
                          .size(40.dp)
                          .clip(RoundedCornerShape(12.dp))
                          .background(MintGreen),
                        contentAlignment = Alignment.Center,
                      ) {
                        Icon(icon, contentDescription = null, tint = DarkGreen)
                      }
                      Text(
                        text = label,
                        style = MaterialTheme.typography.labelLarge,
                        color = TextPrimary,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                      )
                    }
                  }
                }
              }
            }
          }
        }
      }

      // Doctor & Supervisor Updates
      item {
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
          Text(
            text = strings.doctorSupervisorUpdates,
            style = MaterialTheme.typography.headlineSmall,
            color = TextPrimary,
          )
          snap.latestDoctorAdvice?.let { advice ->
            SwasthCard(onClick = onOpenNotifications) {
              Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
              ) {
                Row(
                  verticalAlignment = Alignment.CenterVertically,
                  horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                  Icon(Icons.Filled.MedicalServices, contentDescription = null, tint = PrimaryGreen, modifier = Modifier.size(18.dp))
                  Text("Doctor's Advice", style = MaterialTheme.typography.labelLarge, color = DarkGreen)
                }
                Icon(Icons.Filled.ChevronRight, contentDescription = null, tint = TextSecondary)
              }
              Text(advice.message, style = MaterialTheme.typography.bodyMedium, color = TextPrimary)
              Text("${advice.authorName} • ${advice.villageName}", style = MaterialTheme.typography.bodyMedium, color = TextMuted)
            }
          }
          snap.latestSupervisorAdvisory?.let { sup ->
            SwasthCard(onClick = onOpenNotifications) {
              Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
              ) {
                Icon(Icons.Filled.Campaign, contentDescription = null, tint = WarningAmber, modifier = Modifier.size(18.dp))
                Text("Supervisor Advisory", style = MaterialTheme.typography.labelLarge, color = OnWarningContainer)
              }
              Text(sup.message, style = MaterialTheme.typography.bodyMedium, color = TextPrimary)
            }
          }
        }
      }
    }
  }
}

@Composable
private fun KpiStatTile(
  count: String,
  label: String,
  icon: ImageVector,
  containerColor: Color,
  contentColor: Color,
  onClick: () -> Unit,
  modifier: Modifier = Modifier,
) {
  SwasthCard(
    modifier = modifier,
    contentPadding = PaddingValues(14.dp),
    onClick = onClick,
  ) {
    Row(
      modifier = Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.SpaceBetween,
      verticalAlignment = Alignment.CenterVertically,
    ) {
      Box(
        modifier = Modifier
          .size(38.dp)
          .clip(RoundedCornerShape(12.dp))
          .background(containerColor),
        contentAlignment = Alignment.Center,
      ) {
        Icon(icon, contentDescription = null, tint = contentColor, modifier = Modifier.size(20.dp))
      }
      Text(text = count, style = TabularHeadlineStyle, color = TextPrimary)
    }
    Text(text = label, style = MaterialTheme.typography.bodyMedium, color = TextMuted, maxLines = 1)
  }
}

@Composable
fun HouseholdRegistrationScreen(
  uiState: SwasthUiState,
  strings: AppStrings,
  onBack: () -> Unit,
  onRegisterHousehold: (headName: String, houseNo: String, village: String, locality: String, phone: String?) -> Household,
  onAddMemberToFamily: (String) -> Unit,
  getMembers: (String) -> List<Patient>,
) {
  var headName by remember { mutableStateOf("") }
  var houseNumber by remember { mutableStateOf("") }
  var selectedVillage by remember { mutableStateOf("Rampur") }
  var locality by remember { mutableStateOf("") }
  var phone by remember { mutableStateOf("") }
  var errorText by remember { mutableStateOf<String?>(null) }
  var savedHousehold by remember { mutableStateOf<Household?>(null) }

  val villages = listOf("Rampur", "Mohanlalganj", "Sissendi")

  Column(modifier = Modifier.fillMaxSize().background(SurfaceBg)) {
    ScreenTopBar(
      title = strings.registerHouseholdTitle,
      onBack = onBack,
      trailing = {
        Surface(shape = RoundedCornerShape(999.dp), color = SurfaceMuted) {
          Text(
            text = "Step 1 of 2",
            style = MaterialTheme.typography.labelMedium,
            color = TextMuted,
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
      SwasthCard {
        Text("Household Details", style = MaterialTheme.typography.headlineSmall, color = TextPrimary)

        OutlinedTextField(
          value = headName,
          onValueChange = { headName = it; errorText = null },
          label = { Text("Household Head Name *") },
          placeholder = { Text("e.g. Ramesh Yadav") },
          singleLine = true,
          shape = RoundedCornerShape(14.dp),
          modifier = Modifier.fillMaxWidth(),
        )

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
          OutlinedTextField(
            value = houseNumber,
            onValueChange = { houseNumber = it; errorText = null },
            label = { Text("House No. *") },
            placeholder = { Text("e.g. 28") },
            singleLine = true,
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier.weight(1f),
          )
          OutlinedTextField(
            value = locality,
            onValueChange = { locality = it },
            label = { Text("Locality / Tola") },
            placeholder = { Text("East Tola") },
            singleLine = true,
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier.weight(1.3f),
          )
        }

        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
          Text("Village / Ward", style = MaterialTheme.typography.labelLarge, color = TextPrimary)
          Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            villages.forEach { v ->
              SelectableChip(
                label = v,
                selected = selectedVillage == v,
                onClick = { selectedVillage = v },
                modifier = Modifier.weight(1f),
              )
            }
          }
        }

        OutlinedTextField(
          value = phone,
          onValueChange = { raw -> phone = raw.filter { it.isDigit() }.take(10) },
          label = { Text("Phone (Optional)") },
          placeholder = { Text("10-digit mobile number") },
          keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
          singleLine = true,
          shape = RoundedCornerShape(14.dp),
          modifier = Modifier.fillMaxWidth(),
        )

        if (errorText != null) {
          Text(errorText!!, color = CriticalRed, style = MaterialTheme.typography.bodyMedium)
        }

        BigPrimaryButton(
          text = strings.saveHouseholdLocally,
          onClick = {
            if (headName.trim().length < 2 || houseNumber.trim().isEmpty()) {
              errorText = "Please enter the Household Head Name and House Number."
            } else {
              val created = onRegisterHousehold(headName, houseNumber, selectedVillage, locality, phone)
              savedHousehold = created
            }
          },
        )
      }

      // Show newly saved confirmation card OR let worker add members to an existing saved family
      val previewFamily = savedHousehold ?: uiState.households.firstOrNull()
      if (previewFamily != null) {
        val members = getMembers(previewFamily.id)
        SwasthCard(
          borderColor = if (savedHousehold != null) PrimaryGreen else BorderOutline,
        ) {
          Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
          ) {
            Column(modifier = Modifier.weight(1f)) {
              Text(
                text = "${previewFamily.houseNumber} • ${previewFamily.headName}",
                style = MaterialTheme.typography.titleMedium,
                color = TextPrimary,
              )
              Text(
                text = "${previewFamily.householdCode} • ${previewFamily.villageName}",
                style = MaterialTheme.typography.bodyMedium,
                color = DarkGreen,
              )
            }
            SyncPill(status = previewFamily.syncStatus)
          }

          Text(
            text = "Members (${members.size})",
            style = MaterialTheme.typography.labelLarge,
            color = TextPrimary,
          )
          if (members.isEmpty()) {
            Text(
              text = "No members added yet. Tap Add Member to register family members offline.",
              style = MaterialTheme.typography.bodyMedium,
              color = TextMuted,
            )
          } else {
            members.forEach { m ->
              Row(
                modifier = Modifier
                  .fillMaxWidth()
                  .clip(RoundedCornerShape(12.dp))
                  .background(SurfaceBg)
                  .padding(10.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
              ) {
                Text("${m.fullName} • ${m.ageYears}${m.gender.code}", style = MaterialTheme.typography.bodyMedium)
                RiskBadge(riskLevel = m.riskLevel, language = uiState.auth.language)
              }
            }
          }

          Surface(
            modifier = Modifier
              .fillMaxWidth()
              .clickable { onAddMemberToFamily(previewFamily.id) },
            shape = RoundedCornerShape(14.dp),
            color = MintGreen,
          ) {
            Row(
              modifier = Modifier.padding(12.dp),
              horizontalArrangement = Arrangement.Center,
              verticalAlignment = Alignment.CenterVertically,
            ) {
              Icon(Icons.Filled.Add, contentDescription = null, tint = DarkGreen)
              Spacer(Modifier.width(6.dp))
              Text("Add Member to ${previewFamily.houseNumber}", color = DarkGreen, style = MaterialTheme.typography.labelLarge)
            }
          }
        }
      }
    }
  }
}

@Composable
fun AddMemberScreen(
  household: Household?,
  strings: AppStrings,
  onBack: () -> Unit,
  onSaveMember: (fullName: String, ageYears: Int, ageMonths: Int?, gender: Gender, categories: List<PatientCategory>, gestationWeeks: Int?, photoPath: String?) -> Unit,
) {
  var fullName by remember { mutableStateOf("") }
  var ageText by remember { mutableStateOf("") }
  var gestationText by remember { mutableStateOf("") }
  var selectedGender by remember { mutableStateOf(Gender.F) }
  var selectedCategories by remember { mutableStateOf(setOf(PatientCategory.GENERAL)) }
  var photoPath by remember { mutableStateOf<String?>(null) }
  var showMissingPhotoPrompt by remember { mutableStateOf(false) }
  var errorMsg by remember { mutableStateOf<String?>(null) }

  val isPregnantSelected = selectedCategories.contains(PatientCategory.PREGNANT)

  Column(modifier = Modifier.fillMaxSize().background(SurfaceBg)) {
    ScreenTopBar(
      title = strings.addMemberTitle,
      onBack = onBack,
      trailing = {
        Text(
          text = household?.houseNumber ?: "House",
          style = MaterialTheme.typography.labelLarge,
          color = DarkGreen,
        )
      },
    )

    Column(
      modifier = Modifier
        .fillMaxSize()
        .verticalScroll(rememberScrollState())
        .padding(16.dp),
      verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
      SwasthCard {
        if (household != null) {
          Surface(shape = RoundedCornerShape(12.dp), color = MintGreen) {
            Text(
              text = "${household.houseNumber} • Head: ${household.headName} (${household.villageName})",
              style = MaterialTheme.typography.labelLarge,
              color = DarkGreen,
              modifier = Modifier.fillMaxWidth().padding(12.dp),
            )
          }
        }

        OutlinedTextField(
          value = fullName,
          onValueChange = { fullName = it; errorMsg = null },
          label = { Text("Full Name *") },
          placeholder = { Text("e.g. Sunita Devi") },
          singleLine = true,
          shape = RoundedCornerShape(14.dp),
          modifier = Modifier.fillMaxWidth(),
        )

        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
          OutlinedTextField(
            value = ageText,
            onValueChange = { raw -> ageText = raw.filter { it.isDigit() }.take(3); errorMsg = null },
            label = { Text("Age (Years) *") },
            placeholder = { Text("28") },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            singleLine = true,
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier.weight(1f),
          )
          Column(modifier = Modifier.weight(1.2f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text("Gender", style = MaterialTheme.typography.labelLarge, color = TextPrimary)
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
              Gender.entries.forEach { g ->
                SelectableChip(
                  label = g.code,
                  selected = selectedGender == g,
                  onClick = { selectedGender = g },
                  modifier = Modifier.weight(1f),
                )
              }
            }
          }
        }

        PatientPhotoCaptureCard(
          photoPath = photoPath,
          strings = strings,
          onPhotoChanged = { photoPath = it },
        )

        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
          Text("Health Categories", style = MaterialTheme.typography.labelLarge, color = TextPrimary)
          val gridCategories = listOf(
            PatientCategory.PREGNANT,
            PatientCategory.CHILD_UNDER_5,
            PatientCategory.ELDERLY,
            PatientCategory.HIGH_BP,
            PatientCategory.DIABETES,
            PatientCategory.TB,
          )
          gridCategories.chunked(2).forEach { pair ->
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
              pair.forEach { cat ->
                val active = cat in selectedCategories
                SelectableChip(
                  label = cat.labelEn,
                  selected = active,
                  onClick = {
                    val next = selectedCategories.toMutableSet()
                    if (active) next.remove(cat) else {
                      next.add(cat)
                      next.remove(PatientCategory.GENERAL)
                    }
                    selectedCategories = next.ifEmpty { setOf(PatientCategory.GENERAL) }
                  },
                  modifier = Modifier.weight(1f),
                )
              }
            }
          }

          SelectableChip(
            label = PatientCategory.GENERAL.labelEn,
            selected = PatientCategory.GENERAL in selectedCategories,
            onClick = { selectedCategories = setOf(PatientCategory.GENERAL) },
            modifier = Modifier.fillMaxWidth(),
          )
        }

        if (isPregnantSelected) {
          OutlinedTextField(
            value = gestationText,
            onValueChange = { raw -> gestationText = raw.filter { it.isDigit() }.take(2) },
            label = { Text("Gestation Weeks (Optional)") },
            placeholder = { Text("e.g. 28") },
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            singleLine = true,
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier.fillMaxWidth(),
          )
        }

        Surface(shape = RoundedCornerShape(14.dp), color = MintGreen) {
          Row(
            modifier = Modifier.padding(12.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically,
          ) {
            Icon(Icons.Filled.Info, contentDescription = null, tint = DarkGreen, modifier = Modifier.size(18.dp))
            Text(
              text = "Selected category screening fields (e.g. Pregnancy Danger Signs, Pediatric Respiratory Rate) will automatically appear during health visits.",
              style = MaterialTheme.typography.bodyMedium,
              color = DarkGreen,
            )
          }
        }

        if (errorMsg != null) {
          Text(errorMsg!!, color = CriticalRed, style = MaterialTheme.typography.bodyMedium)
        }

        BigPrimaryButton(
          text = strings.saveMember,
          onClick = {
            val age = ageText.toIntOrNull()
            if (fullName.trim().length < 2 || age == null || age < 0 || age > 120) {
              errorMsg = "Please enter a valid full name and age (0–120)."
            } else if (photoPath == null) {
              showMissingPhotoPrompt = true
            } else {
              onSaveMember(
                fullName,
                age,
                if (age < 5) age * 12 else null,
                selectedGender,
                selectedCategories.toList(),
                gestationText.toIntOrNull(),
                photoPath,
              )
            }
          },
        )
      }
    }
  }

  if (showMissingPhotoPrompt) {
    AlertDialog(
      onDismissRequest = { showMissingPhotoPrompt = false },
      containerColor = WhiteSurface,
      title = { Text("Verification Photo Pending") },
      text = {
        Text(
          "No patient selfie/photo has been captured yet to verify identity and gender (${selectedGender.code}). Recommended: tap Take Photo before saving.",
          style = MaterialTheme.typography.bodyMedium,
        )
      },
      dismissButton = {
        TextButton(
          onClick = {
            showMissingPhotoPrompt = false
            val age = ageText.toIntOrNull() ?: 0
            onSaveMember(
              fullName,
              age,
              if (age < 5) age * 12 else null,
              selectedGender,
              selectedCategories.toList(),
              gestationText.toIntOrNull(),
              null,
            )
          },
        ) {
          Text("Save Without Photo", color = TextMuted)
        }
      },
      confirmButton = {
        TextButton(onClick = { showMissingPhotoPrompt = false }) {
          Text("Add Photo First", color = PrimaryGreen)
        }
      },
    )
  }
}

@Composable
fun PatientSearchScreen(
  uiState: SwasthUiState,
  strings: AppStrings,
  initialFilter: String = "ALL",
  onOpenPatient: (String) -> Unit,
  onStartVisit: (String) -> Unit,
  onRegisterFamily: () -> Unit,
) {
  var searchQuery by remember { mutableStateOf("") }
  var selectedFilter by remember(initialFilter) { mutableStateOf(initialFilter) }

  val filters = listOf(
    "ALL" to "All",
    "RAMPUR" to "Rampur",
    "PREGNANT" to "Pregnant",
    "HIGH_RISK" to "High Risk",
  )

  val filteredPatients = remember(uiState.patients, searchQuery, selectedFilter) {
    val q = searchQuery.trim().lowercase()
    uiState.patients.filter { p ->
      val matchQ =
        q.isEmpty() ||
          p.fullName.lowercase().contains(q) ||
          p.houseNumber.lowercase().contains(q) ||
          p.villageName.lowercase().contains(q)
      val matchF =
        when (selectedFilter) {
          "RAMPUR" -> p.villageName.equals("Rampur", ignoreCase = true)
          "PREGNANT" -> p.isPregnant
          "HIGH_RISK" -> p.riskLevel == RiskLevel.CRITICAL || p.riskLevel == RiskLevel.WARNING
          else -> true
        }
      matchQ && matchF
    }
  }

  Column(modifier = Modifier.fillMaxSize().background(SurfaceBg)) {
    ScreenTopBar(
      title = strings.familiesPatientsTitle,
      trailing = {
        Surface(shape = RoundedCornerShape(999.dp), color = MintGreen) {
          Text(
            text = "Local Search",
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
        top = 14.dp,
        bottom = SwasthSpacing.BottomNavClearance,
      ),
      verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
      item {
        OutlinedTextField(
          value = searchQuery,
          onValueChange = { searchQuery = it },
          placeholder = { Text("Search name, house no, village...") },
          leadingIcon = { Icon(Icons.Filled.Search, contentDescription = null, tint = TextSecondary) },
          singleLine = true,
          shape = RoundedCornerShape(999.dp),
          colors = OutlinedTextFieldDefaults.colors(
            focusedContainerColor = WhiteSurface,
            unfocusedContainerColor = WhiteSurface,
            focusedBorderColor = PrimaryGreen,
            unfocusedBorderColor = BorderOutline,
          ),
          modifier = Modifier.fillMaxWidth(),
        )
      }

      item {
        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
          items(filters) { (key, label) ->
            val selected = selectedFilter == key
            Surface(
              modifier = Modifier.clickable { selectedFilter = key },
              shape = RoundedCornerShape(999.dp),
              color = if (selected) PrimaryGreen else WhiteSurface,
              border = if (selected) null else BorderStroke(1.dp, BorderOutline),
            ) {
              Text(
                text = label,
                color = if (selected) WhiteSurface else TextPrimary,
                style = MaterialTheme.typography.labelMedium,
                modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp),
              )
            }
          }
        }
      }

      if (filteredPatients.isEmpty()) {
        item {
          SwasthCard {
            Column(
              modifier = Modifier.fillMaxWidth().padding(vertical = 20.dp),
              horizontalAlignment = Alignment.CenterHorizontally,
              verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
              Icon(Icons.Filled.FamilyRestroom, contentDescription = null, tint = TextSecondary, modifier = Modifier.size(40.dp))
              Text("No Matching Records Found", style = MaterialTheme.typography.titleMedium, color = TextPrimary)
              Text(
                text = "Register a new family locally so visits can be captured immediately offline.",
                style = MaterialTheme.typography.bodyMedium,
                color = TextMuted,
              )
              Spacer(Modifier.height(4.dp))
              BigPrimaryButton(text = strings.addFamily, onClick = onRegisterFamily)
            }
          }
        }
      } else {
        items(filteredPatients, key = { it.id }) { patient ->
          SwasthCard(onClick = { onOpenPatient(patient.id) }) {
            Row(
              modifier = Modifier.fillMaxWidth(),
              horizontalArrangement = Arrangement.SpaceBetween,
              verticalAlignment = Alignment.Top,
            ) {
              Column(modifier = Modifier.weight(1f)) {
                Text(
                  text = "${patient.fullName} • ${patient.ageYears}${patient.gender.code}",
                  style = MaterialTheme.typography.titleMedium,
                  color = TextPrimary,
                )
                Text(
                  text = "${patient.houseNumber}, ${patient.villageName}",
                  style = MaterialTheme.typography.bodyMedium,
                  color = TextMuted,
                )
              }
              RiskBadge(riskLevel = patient.riskLevel, language = uiState.auth.language)
            }

            if (!patient.latestReason.isNullOrBlank()) {
              Text(
                text = patient.latestReason,
                style = MaterialTheme.typography.bodyMedium,
                color = TextPrimary,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
              )
            }

            Row(
              modifier = Modifier.fillMaxWidth(),
              horizontalArrangement = Arrangement.SpaceBetween,
              verticalAlignment = Alignment.CenterVertically,
            ) {
              SyncPill(status = patient.syncStatus)
              Surface(
                modifier = Modifier.clickable { onStartVisit(patient.id) },
                shape = RoundedCornerShape(10.dp),
                color = MintGreen,
              ) {
                Text(
                  text = "+ Visit",
                  color = DarkGreen,
                  style = MaterialTheme.typography.labelLarge,
                  modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                )
              }
            }
          }
        }
      }
    }
  }
}
