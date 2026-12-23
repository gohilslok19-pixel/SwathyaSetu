package com.swasthsetu.asha

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation3.runtime.NavKey
import androidx.navigation3.runtime.entryProvider
import androidx.navigation3.runtime.rememberNavBackStack
import androidx.navigation3.ui.NavDisplay
import com.swasthsetu.asha.ui.SwasthSetuViewModel
import com.swasthsetu.asha.ui.components.BottomTab
import com.swasthsetu.asha.ui.components.SwasthBottomNavHostOverlay
import com.swasthsetu.asha.ui.i18n.stringsFor
import com.swasthsetu.asha.ui.screens.AddMemberScreen
import com.swasthsetu.asha.ui.screens.AlertsInboxScreen
import com.swasthsetu.asha.ui.screens.CriticalReferralScreen
import com.swasthsetu.asha.ui.screens.DynamicHealthVisitScreen
import com.swasthsetu.asha.ui.screens.FollowUpRemindersScreen
import com.swasthsetu.asha.ui.screens.HomeDashboardScreen
import com.swasthsetu.asha.ui.screens.HouseholdRegistrationScreen
import com.swasthsetu.asha.ui.screens.LoginScreen
import com.swasthsetu.asha.ui.screens.MyPerformanceScreen
import com.swasthsetu.asha.ui.screens.OfflineSyncStatusScreen
import com.swasthsetu.asha.ui.screens.PatientProfileScreen
import com.swasthsetu.asha.ui.screens.PatientSearchScreen
import com.swasthsetu.asha.ui.screens.PatientVisitHistoryScreen
import com.swasthsetu.asha.ui.screens.PinUnlockScreen
import com.swasthsetu.asha.ui.screens.ProfileSettingsScreen
import com.swasthsetu.asha.ui.screens.RiskResultScreen
import com.swasthsetu.asha.ui.screens.SplashScreen
import com.swasthsetu.asha.ui.screens.SyncErrorRetryScreen

@Composable
fun MainNavigation(
  vm: SwasthSetuViewModel = viewModel(),
) {
  val uiState by vm.uiState.collectAsStateWithLifecycle()
  val strings = stringsFor(uiState.auth.language)
  val backStack = rememberNavBackStack(SplashRoute)

  // Enforce inactivity auto-lock on foreground resume when user has PIN configured
  val lifecycleOwner = LocalLifecycleOwner.current
  DisposableEffect(lifecycleOwner) {
    val observer = LifecycleEventObserver { _, event ->
      val current = backStack.lastOrNull()
      when (event) {
        Lifecycle.Event.ON_PAUSE -> {
          if (current != SplashRoute && current != LoginRoute && current != PinUnlockRoute) {
            vm.touchActivity()
          }
        }
        Lifecycle.Event.ON_RESUME -> {
          if (
            current != SplashRoute &&
              current != LoginRoute &&
              current != PinUnlockRoute &&
              vm.shouldRequirePinOnResume()
          ) {
            backStack.clear()
            backStack.add(PinUnlockRoute)
          }
        }
        else -> Unit
      }
    }
    lifecycleOwner.lifecycle.addObserver(observer)
    onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
  }

  val currentRoute = backStack.lastOrNull()
  val activeTab: BottomTab? =
    when (currentRoute) {
      HomeRoute -> BottomTab.HOME
      PatientSearchRoute -> BottomTab.FAMILIES
      is PatientVisitHistoryRoute -> if (currentRoute.patientId == null) BottomTab.VISITS else null
      AlertsInboxRoute -> BottomTab.ALERTS
      ProfileSettingsRoute -> BottomTab.PROFILE
      else -> null
    }

  fun switchToTab(tab: BottomTab) {
    val target: NavKey =
      when (tab) {
        BottomTab.HOME -> HomeRoute
        BottomTab.FAMILIES -> PatientSearchRoute
        BottomTab.VISITS -> PatientVisitHistoryRoute(patientId = null)
        BottomTab.ALERTS -> AlertsInboxRoute
        BottomTab.PROFILE -> ProfileSettingsRoute
      }
    backStack.clear()
    backStack.add(HomeRoute)
    if (target != HomeRoute) backStack.add(target)
  }

  Box(modifier = Modifier.fillMaxSize()) {
    NavDisplay(
      backStack = backStack,
      onBack = {
        if (backStack.size > 1) {
          backStack.removeLastOrNull()
        }
      },
      entryProvider = entryProvider {
        entry<SplashRoute> {
          SplashScreen(
            strings = strings,
            onSplashComplete = {
              val next = vm.determineInitialRoute() as NavKey
              backStack.clear()
              backStack.add(next)
            },
          )
        }

        entry<LoginRoute> {
          LoginScreen(
            uiState = uiState,
            strings = strings,
            onLanguageSelect = vm::setLanguage,
            onLoginSubmit = vm::loginWithCredentials,
            onCompletePinSetup = vm::completePinSetup,
            onEnteredApp = {
              backStack.clear()
              backStack.add(HomeRoute)
            },
          )
        }

        entry<PinUnlockRoute> {
          PinUnlockScreen(
            uiState = uiState,
            strings = strings,
            onVerifyPin = vm::verifyPin,
            onToggleLockWarningPreview = vm::togglePreviewLockWarning,
            onUnlocked = {
              backStack.clear()
              backStack.add(HomeRoute)
            },
            onReconnectOnline = {
              vm.reconnectOnlineFlow()
              backStack.clear()
              backStack.add(LoginRoute)
            },
            onResetPinReconnect = {
              vm.resetPinAndReconnect()
              backStack.clear()
              backStack.add(LoginRoute)
            },
          )
        }

        entry<HomeRoute> {
          HomeDashboardScreen(
            uiState = uiState,
            strings = strings,
            onToggleOnline = vm::toggleOnlineSimulated,
            onOpenNotifications = { switchToTab(BottomTab.ALERTS) },
            onOpenFollowUps = { backStack.add(FollowUpRemindersRoute) },
            onOpenHighRiskPatients = { switchToTab(BottomTab.FAMILIES) },
            onOpenVisitsHistory = { switchToTab(BottomTab.VISITS) },
            onOpenSyncStatus = { backStack.add(OfflineSyncStatusRoute) },
            onOpenPatientProfile = { patientId -> backStack.add(PatientProfileRoute(patientId)) },
            onStartVisitForPatient = { patientId -> backStack.add(DynamicHealthVisitRoute(patientId)) },
            onAddFamily = { backStack.add(HouseholdRegistrationRoute) },
            onAddMemberDefault = {
              val defaultFamId = uiState.households.firstOrNull()?.id
              if (defaultFamId != null) backStack.add(AddMemberRoute(defaultFamId))
              else backStack.add(HouseholdRegistrationRoute)
            },
            onSearchPatients = { switchToTab(BottomTab.FAMILIES) },
            onOpenReferrals = {
              val firstCritical =
                uiState.patients.firstOrNull { it.riskLevel == com.swasthsetu.asha.data.model.RiskLevel.CRITICAL }
              if (firstCritical != null) backStack.add(CriticalReferralRoute(firstCritical.id))
              else backStack.add(FollowUpRemindersRoute)
            },
          )
        }

        entry<HouseholdRegistrationRoute> {
          HouseholdRegistrationScreen(
            uiState = uiState,
            strings = strings,
            onBack = { backStack.removeLastOrNull() },
            onRegisterHousehold = vm::registerHousehold,
            onAddMemberToFamily = { famId -> backStack.add(AddMemberRoute(famId)) },
            getMembers = vm::getMembersForFamily,
          )
        }

        entry<AddMemberRoute> { route ->
          val hh = vm.getHousehold(route.familyId)
          AddMemberScreen(
            household = hh,
            strings = strings,
            onBack = { backStack.removeLastOrNull() },
            onSaveMember = { fullName, ageYears, ageMonths, gender, categories, gestationWeeks, photoPath ->
              val created =
                vm.addMember(
                  route.familyId,
                  fullName,
                  ageYears,
                  ageMonths,
                  gender,
                  categories,
                  gestationWeeks,
                  photoPath,
                )
              backStack.removeLastOrNull()
              backStack.add(PatientProfileRoute(created.id))
            },
          )
        }

        entry<PatientProfileRoute> { route ->
          val detail = vm.getPatientDetail(route.patientId)
          PatientProfileScreen(
            detail = detail,
            uiState = uiState,
            strings = strings,
            onBack = { backStack.removeLastOrNull() },
            onStartNewVisit = { pId -> backStack.add(DynamicHealthVisitRoute(pId)) },
            onViewHistory = { pId -> backStack.add(PatientVisitHistoryRoute(pId)) },
            onMarkFollowUpDone = { pId -> vm.markFollowUpChecked(pId) },
            onProceedToReferral = { pId -> backStack.add(CriticalReferralRoute(pId)) },
            onUpdatePhoto = { pId, newPath -> vm.updatePatientPhoto(pId, newPath) },
          )
        }

        entry<DynamicHealthVisitRoute> { route ->
          DynamicHealthVisitScreen(
            preselectedPatientId = route.preselectedPatientId,
            uiState = uiState,
            strings = strings,
            ruleVersion = vm.getRuleVersion(),
            onEvaluateLive = vm::evaluateRisk,
            onBack = { backStack.removeLastOrNull() },
            onSaveVisit = vm::saveVisit,
            onVisitSaved = { visitId, patientId ->
              backStack.removeLastOrNull()
              backStack.add(RiskResultRoute(visitId = visitId, patientId = patientId))
            },
          )
        }

        entry<RiskResultRoute> { route ->
          val visit = vm.getVisitById(route.visitId)
          val patient = uiState.patients.firstOrNull { it.id == route.patientId }
          RiskResultScreen(
            visit = visit,
            patient = patient,
            strings = strings,
            onBackHome = {
              backStack.clear()
              backStack.add(HomeRoute)
            },
            onProceedToReferral = { pId, vId ->
              backStack.add(CriticalReferralRoute(patientId = pId, visitId = vId))
            },
          )
        }

        entry<CriticalReferralRoute> { route ->
          val detail = vm.getPatientDetail(route.patientId)
          val visit = route.visitId?.let { vm.getVisitById(it) } ?: detail?.visits?.firstOrNull()
          CriticalReferralScreen(
            patient = detail?.patient,
            latestVisit = visit,
            uiState = uiState,
            strings = strings,
            onBack = { backStack.removeLastOrNull() },
            onMarkReferred = vm::markPatientReferred,
          )
        }

        entry<OfflineSyncStatusRoute> {
          OfflineSyncStatusScreen(
            uiState = uiState,
            strings = strings,
            onBack = { backStack.removeLastOrNull() },
            onToggleOnline = vm::toggleOnlineSimulated,
            onSyncNow = { vm.runSyncNow(silent = false) },
            onSaveServerUrl = vm::saveAndSyncServerUrl,
            onInspectActivity = { recordId -> backStack.add(SyncErrorRetryRoute(recordId)) },
          )
        }

        entry<SyncErrorRetryRoute> { route ->
          SyncErrorRetryScreen(
            recordId = route.recordId,
            uiState = uiState,
            strings = strings,
            onBack = { backStack.removeLastOrNull() },
            onRetryNow = vm::retryFailedRecordNow,
            onKeepPending = vm::keepInPendingQueue,
          )
        }

        entry<PatientSearchRoute> {
          PatientSearchScreen(
            uiState = uiState,
            strings = strings,
            onOpenPatient = { pId -> backStack.add(PatientProfileRoute(pId)) },
            onStartVisit = { pId -> backStack.add(DynamicHealthVisitRoute(pId)) },
            onRegisterFamily = { backStack.add(HouseholdRegistrationRoute) },
          )
        }

        entry<PatientVisitHistoryRoute> { route ->
          PatientVisitHistoryScreen(
            patientId = route.patientId,
            uiState = uiState,
            strings = strings,
            onBack = if (route.patientId != null) ({ backStack.removeLastOrNull() }) else null,
            onOpenPatient = { pId -> backStack.add(PatientProfileRoute(pId)) },
          )
        }

        entry<AlertsInboxRoute> {
          AlertsInboxScreen(
            uiState = uiState,
            strings = strings,
            onMarkRead = vm::markAdvisoryRead,
            onOpenPatient = { pId -> backStack.add(PatientProfileRoute(pId)) },
          )
        }

        entry<FollowUpRemindersRoute> {
          FollowUpRemindersScreen(
            uiState = uiState,
            strings = strings,
            onBack = { backStack.removeLastOrNull() },
            onStartVisit = { pId -> backStack.add(DynamicHealthVisitRoute(pId)) },
            onOpenPatient = { pId -> backStack.add(PatientProfileRoute(pId)) },
          )
        }

        entry<MyPerformanceRoute> {
          MyPerformanceScreen(
            uiState = uiState,
            strings = strings,
            onBack = { backStack.removeLastOrNull() },
          )
        }

        entry<ProfileSettingsRoute> {
          ProfileSettingsScreen(
            uiState = uiState,
            strings = strings,
            onLanguageSelect = vm::setLanguage,
            onUpdatePin = vm::completePinSetup,
            onToggleVoiceInput = vm::setVoiceInputEnabled,
            onOpenSyncStatus = { backStack.add(OfflineSyncStatusRoute) },
            onOpenPerformance = { backStack.add(MyPerformanceRoute) },
            onLockApp = {
              vm.touchActivity()
              backStack.clear()
              backStack.add(PinUnlockRoute)
            },
            onLogout = {
              vm.logout()
              backStack.clear()
              backStack.add(LoginRoute)
            },
          )
        }
      },
    )

    if (activeTab != null) {
      SwasthBottomNavHostOverlay(
        selectedTab = activeTab,
        strings = strings,
        unreadAlertsCount = uiState.dashboard.unreadAlertsCount,
        onSelectTab = ::switchToTab,
        onNewVisitClick = { backStack.add(DynamicHealthVisitRoute(null)) },
        modifier = Modifier.align(Alignment.BottomCenter),
      )
    }
  }
}
