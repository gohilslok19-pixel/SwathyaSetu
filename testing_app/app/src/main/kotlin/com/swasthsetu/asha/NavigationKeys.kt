package com.swasthsetu.asha

import androidx.navigation3.runtime.NavKey
import kotlinx.serialization.Serializable

// 18 SwasthSetu Screens represented cleanly via Jetpack Navigation 3 NavKeys
@Serializable data object SplashRoute : NavKey
@Serializable data object LoginRoute : NavKey
@Serializable data object PinUnlockRoute : NavKey
@Serializable data object HomeRoute : NavKey
@Serializable data object HouseholdRegistrationRoute : NavKey
@Serializable data class AddMemberRoute(val familyId: String) : NavKey
@Serializable data class PatientProfileRoute(val patientId: String) : NavKey
@Serializable data class DynamicHealthVisitRoute(val preselectedPatientId: String? = null) : NavKey
@Serializable data class RiskResultRoute(val visitId: String, val patientId: String) : NavKey
@Serializable data class CriticalReferralRoute(val patientId: String, val visitId: String? = null) : NavKey
@Serializable data object OfflineSyncStatusRoute : NavKey
@Serializable data class SyncErrorRetryRoute(val recordId: String) : NavKey
@Serializable data object PatientSearchRoute : NavKey
@Serializable data class PatientVisitHistoryRoute(val patientId: String? = null) : NavKey
@Serializable data object AlertsInboxRoute : NavKey
@Serializable data object FollowUpRemindersRoute : NavKey
@Serializable data object MyPerformanceRoute : NavKey
@Serializable data object ProfileSettingsRoute : NavKey
