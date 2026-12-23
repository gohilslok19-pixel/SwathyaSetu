export type AppLanguage = "en" | "hi";

export interface AppStrings {
  appName: string;
  appSubtitle: string;
  offlineReady: string;
  offlineMode: string;
  onlineMode: string;
  welcomeTitle: string;
  welcomeSub: string;
  workerIdLabel: string;
  passwordLabel: string;
  forgotPassword: string;
  loginButton: string;
  lockAppLabel: string;
  fillDemoButton: string;
  encryptedFooter: string;
  setupPinTitle: string;
  setupPinSub: string;
  savePinContinue: string;
  enterPinTitle: string;
  unlockApp: string;
  forgotPin: string;
  reconnectOnline: string;
  navHome: string;
  navFamilies: string;
  navVisits: string;
  navAlerts: string;
  navProfile: string;
  newVisitFab: string;
  namasteGreeting: string;
  todaysFollowUps: string;
  highRiskPatients: string;
  visitsCompleted: string;
  pendingSync: string;
  needsAttentionToday: string;
  quickActions: string;
  addFamily: string;
  registerPatient: string;
  startHealthVisit: string;
  searchPatient: string;
  viewReferrals: string;
  syncRecords: string;
  doctorSupervisorUpdates: string;
  startVisit: string;
  screeningDisclaimer: string;
  registerHouseholdTitle: string;
  saveHouseholdLocally: string;
  addMemberTitle: string;
  saveMember: string;
  patientProfileTitle: string;
  vitalTrendsTitle: string;
  recentVisitsTitle: string;
  healthVisitTitle: string;
  saveHealthVisit: string;
  riskAssessmentTitle: string;
  onDeviceRulesChip: string;
  criticalRiskTitle: string;
  warningRiskTitle: string;
  normalRiskTitle: string;
  proceedCriticalReferral: string;
  urgentReferralTitle: string;
  callPhc: string;
  markReferred: string;
  syncStatusTitle: string;
  syncNow: string;
  retryFailed: string;
  syncIssueTitle: string;
  retryUploadNow: string;
  keepPendingQueue: string;
  familiesPatientsTitle: string;
  visitHistoryTitle: string;
  alertsAdvisoriesTitle: string;
  followUpRemindersTitle: string;
  myWorkSummaryTitle: string;
  profileSettingsTitle: string;
  logoutLabel: string;
}

const EnglishStrings: AppStrings = {
  appName: "SwasthSetu",
  appSubtitle: "स्वस्थसेतु • ASHA & ANM",
  offlineReady: "Offline-Ready",
  offlineMode: "Offline Mode",
  onlineMode: "Online",
  welcomeTitle: "Welcome Back, Health Worker",
  welcomeSub: "Sign in once to enable offline village screening.",
  workerIdLabel: "Worker ID or Email",
  passwordLabel: "Password",
  forgotPassword: "Forgot password?",
  loginButton: "Login",
  lockAppLabel: "Lock App (Keep 4-Digit PIN)",
  fillDemoButton: "Use Synthetic Demo ASHA (Kavita Demo Worker)",
  encryptedFooter: "Encrypted local storage • PHC verified access",
  setupPinTitle: "Create 4-Digit Offline PIN",
  setupPinSub: "Required to unlock saved village records without internet.",
  savePinContinue: "Save PIN & Enter App",
  enterPinTitle: "Enter your 4-digit PIN",
  unlockApp: "Unlock App",
  forgotPin: "Forgot PIN?",
  reconnectOnline: "Reconnect online",
  navHome: "Home",
  navFamilies: "Families",
  navVisits: "Visits",
  navAlerts: "Alerts",
  navProfile: "Profile",
  newVisitFab: "New Visit",
  namasteGreeting: "Namaste",
  todaysFollowUps: "Today's Follow-ups",
  highRiskPatients: "High-Risk Patients",
  visitsCompleted: "Visits Completed",
  pendingSync: "Pending Sync",
  needsAttentionToday: "Needs Attention Today",
  quickActions: "Quick Actions",
  addFamily: "Add Family",
  registerPatient: "Register Patient",
  startHealthVisit: "Start Health Visit",
  searchPatient: "Search Patient",
  viewReferrals: "View Referrals",
  syncRecords: "Sync Records",
  doctorSupervisorUpdates: "Doctor & Supervisor Updates",
  startVisit: "Start Visit",
  screeningDisclaimer:
    "Screening alert based on approved clinical rule sets — medical assessment required. Final decision belongs to a qualified doctor.",
  registerHouseholdTitle: "Register Household",
  saveHouseholdLocally: "Save Household Locally",
  addMemberTitle: "Add Member",
  saveMember: "Save Member",
  patientProfileTitle: "Patient Profile",
  vitalTrendsTitle: "Vital Trends",
  recentVisitsTitle: "Recent Visits",
  healthVisitTitle: "Health Visit",
  saveHealthVisit: "Save Health Visit",
  riskAssessmentTitle: "Risk Assessment",
  onDeviceRulesChip: "On-Device Rules",
  criticalRiskTitle: "Critical Risk — Urgent Referral",
  warningRiskTitle: "Needs Attention — Follow-up Required",
  normalRiskTitle: "Normal / Routine Screening",
  proceedCriticalReferral: "Proceed to Critical Referral",
  urgentReferralTitle: "Urgent Referral",
  callPhc: "Call PHC",
  markReferred: "Mark Referred",
  syncStatusTitle: "Sync Status",
  syncNow: "Sync Now",
  retryFailed: "Retry Failed",
  syncIssueTitle: "Sync Issue",
  retryUploadNow: "Retry Upload Now",
  keepPendingQueue: "Keep in Pending Queue",
  familiesPatientsTitle: "Families & Patients",
  visitHistoryTitle: "Visit History",
  alertsAdvisoriesTitle: "Alerts & Advisories",
  followUpRemindersTitle: "Follow-up Reminders",
  myWorkSummaryTitle: "My Work Summary",
  profileSettingsTitle: "Profile & Settings",
  logoutLabel: "Logout",
};

const HindiStrings: AppStrings = {
  appName: "SwasthSetu",
  appSubtitle: "स्वस्थसेतु • आशा व एएनएम",
  offlineReady: "ऑफ़लाइन तैयार",
  offlineMode: "ऑफ़लाइन मोड",
  onlineMode: "ऑनलाइन",
  welcomeTitle: "स्वागत है, स्वास्थ्य कार्यकर्ता",
  welcomeSub: "ऑफ़लाइन गाँव स्क्रीनिंग शुरू करने के लिए लॉगिन करें।",
  workerIdLabel: "कार्यकर्ता आईडी या ईमेल",
  passwordLabel: "पासवर्ड",
  forgotPassword: "पासवर्ड भूल गए?",
  loginButton: "लॉगिन करें",
  lockAppLabel: "ऐप लॉक करें (पिन सुरक्षित रखें)",
  fillDemoButton: "डेमो आशा खाता भरें (कविता डेमो)",
  encryptedFooter: "एन्क्रिप्टेड स्थानीय संग्रह • पीएचसी सत्यापित प्रवेश",
  setupPinTitle: "4-अंकीय ऑफ़लाइन पिन बनाएं",
  setupPinSub: "बिना इंटरनेट के गाँव के रिकॉर्ड खोलने के लिए आवश्यक।",
  savePinContinue: "पिन सहेजें और आगे बढ़ें",
  enterPinTitle: "अपना 4-अंकीय पिन दर्ज करें",
  unlockApp: "ऐप अनलॉक करें",
  forgotPin: "पिन भूल गए?",
  reconnectOnline: "ऑनलाइन जुड़ें",
  navHome: "होम",
  navFamilies: "परिवार",
  navVisits: "विज़िट",
  navAlerts: "अलर्ट",
  navProfile: "प्रोफ़ाइल",
  newVisitFab: "नई विज़िट",
  namasteGreeting: "नमस्ते",
  todaysFollowUps: "आज के फॉलो-अप",
  highRiskPatients: "उच्च जोखिम मरीज",
  visitsCompleted: "पूरी हुई विज़िट",
  pendingSync: "सिंक लंबित",
  needsAttentionToday: "आज ध्यान देने योग्य",
  quickActions: "त्वरित कार्य",
  addFamily: "परिवार जोड़ें",
  registerPatient: "मरीज जोड़ें",
  startHealthVisit: "जांच शुरू करें",
  searchPatient: "मरीज खोजें",
  viewReferrals: "रेफरल देखें",
  syncRecords: "डेटा सिंक करें",
  doctorSupervisorUpdates: "डॉक्टर व सुपरवाइज़र संदेश",
  startVisit: "विज़िट शुरू करें",
  screeningDisclaimer:
    "स्वीकृत क्लिनिकल नियमों पर आधारित स्क्रीनिंग अलर्ट — अंतिम चिकित्सा निर्णय योग्य डॉक्टर का होता है।",
  registerHouseholdTitle: "परिवार पंजीकरण",
  saveHouseholdLocally: "फ़ोन में परिवार सहेजें",
  addMemberTitle: "सदस्य जोड़ें",
  saveMember: "सदस्य सहेजें",
  patientProfileTitle: "मरीज प्रोफ़ाइल",
  vitalTrendsTitle: "स्वास्थ्य रुझान",
  recentVisitsTitle: "हाल की विज़िट",
  healthVisitTitle: "स्वास्थ्य विज़िट",
  saveHealthVisit: "विज़िट सहेजें",
  riskAssessmentTitle: "जोखिम मूल्यांकन",
  onDeviceRulesChip: "ऑन-डिवाइस नियम",
  criticalRiskTitle: "गंभीर जोखिम — तत्काल रेफरल",
  warningRiskTitle: "ध्यान आवश्यक — फॉलो-अप करें",
  normalRiskTitle: "सामान्य / नियमित जांच",
  proceedCriticalReferral: "तत्काल रेफरल पर जाएं",
  urgentReferralTitle: "तत्काल रेफरल",
  callPhc: "पीएचसी कॉल करें",
  markReferred: "रेफर किया चिह्नित करें",
  syncStatusTitle: "सिंक स्थिति",
  syncNow: "अभी सिंक करें",
  retryFailed: "पुनः प्रयास करें",
  syncIssueTitle: "सिंक समस्या",
  retryUploadNow: "अभी पुनः अपलोड करें",
  keepPendingQueue: "कतार में सुरक्षित रखें",
  familiesPatientsTitle: "परिवार और मरीज",
  visitHistoryTitle: "विज़िट इतिहास",
  alertsAdvisoriesTitle: "अलर्ट और सलाह",
  followUpRemindersTitle: "फॉलो-अप रिमाइंडर",
  myWorkSummaryTitle: "मेरा कार्य सारांश",
  profileSettingsTitle: "प्रोफ़ाइल और सेटिंग्स",
  logoutLabel: "लॉगआउट",
};

export function stringsFor(lang: AppLanguage): AppStrings {
  return lang === "hi" ? HindiStrings : EnglishStrings;
}
