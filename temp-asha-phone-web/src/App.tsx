import React, { useCallback, useEffect, useState } from "react";
import {
  Bell,
  ClipboardList,
  ExternalLink,
  Home,
  Plus,
  RotateCcw,
  User,
  Users,
  Wifi,
} from "lucide-react";
import {
  createInitialStore,
  evaluateDeterministicRisk,
  loadStore,
  saveStore,
  type AppLocalStore,
  type HealthVisit,
  type Household,
  type Patient,
} from "./data/seedAndStore";
import { stringsFor, type AppLanguage } from "./data/strings";
import { syncPendingRecordsToBackend } from "./services/syncClient";
import { SplashAnimationScreen } from "./components/SplashAnimation";
import { LoginScreen, PinSetupScreen, PinUnlockScreen } from "./components/LoginAndPinScreens";
import {
  AddMemberScreen,
  FamiliesSearchScreen,
  HomeDashboardScreen,
  HouseholdRegistrationScreen,
  PatientProfileScreen,
} from "./components/HomeAndFamilyScreens";
import {
  CriticalReferralScreen,
  DynamicHealthVisitWizard,
  RiskResultScreen,
} from "./components/VisitAndReferralScreens";
import {
  AlertsInboxScreen,
  FollowUpsScreen,
  OfflineSyncStatusScreen,
  PerformanceScreen,
  ProfileSettingsScreen,
  SyncErrorRetryScreen,
  VisitHistoryScreen,
} from "./components/SyncInboxProfileScreens";

type Route =
  | { name: "SPLASH" }
  | { name: "LOGIN" }
  | { name: "PIN_SETUP" }
  | { name: "PIN_UNLOCK" }
  | { name: "HOME" }
  | { name: "FAMILIES" }
  | { name: "VISITS" }
  | { name: "ALERTS" }
  | { name: "PROFILE" }
  | { name: "ADD_FAMILY" }
  | { name: "ADD_MEMBER"; familyId: string }
  | { name: "PATIENT"; patientId: string }
  | { name: "NEW_VISIT"; patientId?: string }
  | { name: "RISK_RESULT"; visitId: string; patientId: string }
  | { name: "REFERRAL"; patientId: string }
  | { name: "SYNC_STATUS" }
  | { name: "SYNC_ISSUE"; recordId: string }
  | { name: "FOLLOW_UPS" }
  | { name: "PERFORMANCE" };

export const App: React.FC = () => {
  const [store, setStore] = useState<AppLocalStore>(() => loadStore());
  const [route, setRoute] = useState<Route>({ name: "SPLASH" });
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const [snackbarText, setSnackbarText] = useState<string | null>(null);
  const [websiteUrl, setWebsiteUrl] = useState("http://localhost:3000/doctor");
  const [supervisorUrl, setSupervisorUrl] = useState("http://localhost:3000/supervisor");

  useEffect(() => {
    saveStore(store);
  }, [store]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setWebsiteUrl(`${window.location.protocol}//${window.location.hostname}:3000/doctor`);
      setSupervisorUrl(`${window.location.protocol}//${window.location.hostname}:3000/supervisor`);
    }
  }, []);

  useEffect(() => {
    if (!snackbarText) return;
    const t = window.setTimeout(() => setSnackbarText(null), 3800);
    return () => window.clearTimeout(t);
  }, [snackbarText]);

  const strings = stringsFor(store.language);

  const runLiveSync = useCallback(
    async (currentStore: AppLocalStore) => {
      if (!currentStore.isOnline) {
        setSyncMsg("Device is offline. Records stay safely queued locally.");
        setSnackbarText("Offline — visits queued locally in SQLite store.");
        return;
      }
      const pendingItems = currentStore.syncQueue.filter(
        (i) => i.status === "PENDING_SYNC" || i.status === "SYNC_FAILED"
      );

      setIsSyncing(true);
      const pendingIds = new Set(pendingItems.map((p) => p.recordId));
      const visits = currentStore.visits.filter((v) => pendingIds.has(v.id));

      const neededPatientIds = new Set<string>(
        currentStore.patients.filter((p) => pendingIds.has(p.id)).map((p) => p.id)
      );
      for (const v of visits) {
        const pat = currentStore.patients.find((p) => p.id === v.patientId);
        if (pat && pat.syncStatus !== "SYNCED") neededPatientIds.add(pat.id);
      }

      const neededFamilyIds = new Set<string>(
        currentStore.families.filter((f) => pendingIds.has(f.id)).map((f) => f.id)
      );
      for (const pid of neededPatientIds) {
        const pat = currentStore.patients.find((p) => p.id === pid);
        const fam = pat ? currentStore.families.find((f) => f.id === pat.familyId) : undefined;
        if (fam && fam.syncStatus !== "SYNCED") neededFamilyIds.add(fam.id);
      }

      const result = await syncPendingRecordsToBackend({
        families: currentStore.families.filter((f) => neededFamilyIds.has(f.id)),
        patients: currentStore.patients.filter((p) => neededPatientIds.has(p.id)),
        visits,
        allPatients: currentStore.patients,
      });

      const acceptedSet = new Set(result.acceptedIds);
      const nowIso = new Date().toISOString();

      setStore((prev) => {
        const readMap = new Map(prev.advisories.map((a) => [a.id, a.isRead]));
        const pulledIds = new Set(result.advisories.map((a) => a.id));
        const mergedAdvisories =
          result.advisories.length > 0
            ? [
                ...result.advisories.map((a) => ({
                  ...a,
                  isRead: a.isRead || Boolean(readMap.get(a.id)),
                })),
                ...prev.advisories.filter((a) => !pulledIds.has(a.id)),
              ].slice(0, 30)
            : prev.advisories;

        return {
          ...prev,
          lastSyncedAt:
            acceptedSet.size > 0 || result.advisories.length > 0 ? nowIso : prev.lastSyncedAt,
          advisories: mergedAdvisories,
          families: prev.families.map((f) =>
            acceptedSet.has(f.id) ? { ...f, syncStatus: "SYNCED" } : f
          ),
          patients: prev.patients.map((p) =>
            acceptedSet.has(p.id) ? { ...p, syncStatus: "SYNCED" } : p
          ),
          visits: prev.visits.map((v) =>
            acceptedSet.has(v.id) ? { ...v, syncStatus: "SYNCED", lastSyncError: undefined } : v
          ),
          syncQueue: prev.syncQueue.map((item) => {
            if (acceptedSet.has(item.recordId)) {
              return {
                ...item,
                status: "SYNCED",
                subtitle: "Server confirmed",
                errorMessage: undefined,
                updatedAt: nowIso,
              };
            }
            const failed = result.failed.find((f) => f.id === item.recordId);
            if (failed) {
              return {
                ...item,
                status: "SYNC_FAILED",
                subtitle: "Retry needed",
                errorMessage: failed.reason,
                updatedAt: nowIso,
              };
            }
            return item;
          }),
        };
      });

      setSyncMsg(result.message);
      setSnackbarText(result.message);
      setIsSyncing(false);
    },
    []
  );

  const handleSplashDone = useCallback(() => {
    setRoute(() => {
      if (!store.loggedIn) return { name: "LOGIN" };
      if (!store.pin) return { name: "PIN_SETUP" };
      return { name: "PIN_UNLOCK" };
    });
  }, [store.loggedIn, store.pin]);

  const registerHousehold = (input: {
    headName: string;
    houseNumber: string;
    locality: string;
    phone?: string;
  }): Household => {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const formattedHouse = input.houseNumber.trim().toLowerCase().startsWith("house")
      ? input.houseNumber.trim()
      : `House #${input.houseNumber.trim()}`;
    const fam: Household = {
      id,
      householdCode: `HH-DEV-${id.slice(0, 4).toUpperCase()}`,
      villageId: store.user.villageId,
      villageName: store.user.villageName,
      headName: input.headName.trim(),
      houseNumber: formattedHouse,
      locality: input.locality.trim() || "Main Tola",
      phone: input.phone,
      createdBy: store.user.id,
      createdAt: now,
      updatedAt: now,
      syncStatus: "PENDING_SYNC",
    };

    const sq = {
      id: `sq-${id}`,
      recordType: "FAMILY" as const,
      recordId: fam.id,
      title: `${fam.houseNumber} • Registration`,
      subtitle: `${fam.householdCode} • Queued locally`,
      status: "PENDING_SYNC" as const,
      attemptCount: 0,
      updatedAt: now,
    };

    setStore((prev) => ({
      ...prev,
      families: [fam, ...prev.families],
      syncQueue: [sq, ...prev.syncQueue],
    }));
    return fam;
  };

  const addMember = (input: {
    familyId: string;
    fullName: string;
    ageYears: number;
    gender: "F" | "M" | "O";
    isPregnant: boolean;
    gestationWeeks?: number;
  }): Patient => {
    const fam = store.families.find((f) => f.id === input.familyId) ?? store.families[0]!;
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const patient: Patient = {
      id,
      familyId: fam.id,
      villageId: fam.villageId,
      villageName: fam.villageName,
      houseNumber: fam.houseNumber,
      fullName: input.fullName,
      ageYears: input.ageYears,
      gender: input.gender,
      categories: input.isPregnant ? ["pregnant"] : ["general"],
      isPregnant: input.isPregnant,
      gestationWeeks: input.gestationWeeks,
      riskLevel: "NORMAL",
      referralStatus: "NEW",
      latestReason: "Registered locally — screening due",
      ashaName: store.user.fullName,
      createdAt: now,
      updatedAt: now,
      syncStatus: "PENDING_SYNC",
    };

    const sq = {
      id: `sq-${id}`,
      recordType: "PATIENT" as const,
      recordId: patient.id,
      title: `${patient.fullName} • Member Added`,
      subtitle: `${fam.houseNumber} • Queued locally`,
      status: "PENDING_SYNC" as const,
      attemptCount: 0,
      updatedAt: now,
    };

    setStore((prev) => ({
      ...prev,
      patients: [patient, ...prev.patients],
      syncQueue: [sq, ...prev.syncQueue],
    }));
    return patient;
  };

  const saveVisit = (input: {
    patient: Patient;
    visitType: string;
    bpSystolic?: number;
    bpDiastolic?: number;
    temperatureF?: number;
    spo2?: number;
    respiratoryRate?: number;
    bloodSugarRbs?: number;
    symptoms: string[];
    notes?: string;
    activityContext: {
      recent_activity: string;
      recent_heat_exposure: string;
      resting_before_measurement: boolean;
    };
  }): HealthVisit => {
    const evalOut = evaluateDeterministicRisk({
      bpSystolic: input.bpSystolic,
      bpDiastolic: input.bpDiastolic,
      temperatureF: input.temperatureF,
      bloodSugarRbs: input.bloodSugarRbs,
      spo2: input.spo2,
      respiratoryRate: input.respiratoryRate,
      symptoms: input.symptoms,
      ageYears: input.patient.ageYears,
      isPregnant: input.patient.isPregnant,
    });

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const visit: HealthVisit = {
      id,
      patientId: input.patient.id,
      patientName: input.patient.fullName,
      villageId: input.patient.villageId,
      recordedBy: store.user.id,
      deviceId: store.user.deviceId,
      visitType: input.visitType,
      bpSystolic: input.bpSystolic,
      bpDiastolic: input.bpDiastolic,
      bloodSugarRbs: input.bloodSugarRbs,
      temperatureF: input.temperatureF,
      spo2: input.spo2,
      respiratoryRate: input.respiratoryRate,
      symptoms: input.symptoms,
      notes: input.notes,
      riskLevel: evalOut.riskLevel,
      screeningRiskLevel: evalOut.screeningRiskLevel,
      riskScore: evalOut.score,
      riskReasons: evalOut.reasons,
      ruleVersion: "1.0.0",
      recordedAt: now,
      syncStatus: "PENDING_SYNC",
      retryCount: 0,
      activityContext: input.activityContext,
    };

    const sq = {
      id: `sq-${id}`,
      recordType: "VISIT" as const,
      recordId: visit.id,
      title: `${input.patient.fullName} • ${evalOut.screeningRiskLevel} Visit`,
      subtitle: store.isOnline ? "Syncing to PHC backend..." : "Waiting for network",
      status: "PENDING_SYNC" as const,
      attemptCount: 0,
      updatedAt: now,
    };

    const nextStore: AppLocalStore = {
      ...store,
      visits: [visit, ...store.visits],
      patients: store.patients.map((p) =>
        p.id === input.patient.id
          ? {
              ...p,
              riskLevel: evalOut.riskLevel,
              latestReason: evalOut.reasons[0] ?? "Routine screening recorded",
              lastVisitAt: now,
              updatedAt: now,
              referralStatus: evalOut.riskLevel === "CRITICAL" ? "NEW" : p.referralStatus,
            }
          : p
      ),
      syncQueue: [sq, ...store.syncQueue],
    };

    setStore(nextStore);
    if (nextStore.isOnline) {
      void runLiveSync(nextStore);
    }
    return visit;
  };

  const showBottomNav =
    route.name === "HOME" ||
    route.name === "FAMILIES" ||
    route.name === "VISITS" ||
    route.name === "ALERTS" ||
    route.name === "PROFILE";

  const currentClock = new Date().toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  return (
    <div className="desktop-stage">
      {/* Laptop Control Toolbar outside phone bezel */}
      <div className="desktop-toolbar">
        <div className="desktop-toolbar-left">
          <img
            src="/drawables/swasthyasetu_emblem_logo.png"
            alt="SwasthSetu"
            style={{ width: 32, height: 32, objectFit: "contain" }}
          />
          <div>
            <p className="desktop-toolbar-title">
              SwasthSetu ASHA Flutter-Style App (9:16.5 • :3001)
            </p>
            <p className="desktop-toolbar-sub">
              Material 3 Android viewport with live 2-way sync across Doctor & Supervisor websites (:3000)
            </p>
          </div>
        </div>

        <div className="desktop-toolbar-actions">
          <button
            type="button"
            className="toolbar-btn"
            onClick={() => void runLiveSync(store)}
            disabled={isSyncing}
          >
            {isSyncing ? "Syncing..." : "Sync App ↔ Portal"}
          </button>
          <button
            type="button"
            className="toolbar-btn"
            onClick={() => setRoute({ name: "SPLASH" })}
          >
            <RotateCcw size={13} /> Replay Intro
          </button>
          <a
            href={websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="toolbar-btn toolbar-btn-primary"
          >
            Doctor Web (:3000) <ExternalLink size={13} />
          </a>
          <a
            href={supervisorUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="toolbar-btn"
          >
            Supervisor Web (:3000) <ExternalLink size={13} />
          </a>
        </div>
      </div>

      {/* Realistic Android Phone Shell */}
      <div className="phone-bezel">
        <div className="phone-screen">
          {/* Android Top Status Bar */}
          <div className={`android-status-bar ${route.name === "SPLASH" ? "splash-bar" : ""}`}>
            <span className="tabular-num">{currentClock}</span>
            <div className="phone-camera-punch" />
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Wifi size={12} />
              <span>100%</span>
            </div>
          </div>

          {/* Active Android Flutter Route Viewport */}
          <div className="phone-content">
            <div key={route.name} className="flutter-route-page">
            {route.name === "SPLASH" ? (
              <SplashAnimationScreen strings={strings} onComplete={handleSplashDone} />
            ) : null}

            {route.name === "LOGIN" ? (
              <LoginScreen
                store={store}
                strings={strings}
                onLanguageSelect={(lang: AppLanguage) => setStore((s) => ({ ...s, language: lang }))}
                onLoginSuccess={() => {
                  setStore((s) => ({ ...s, loggedIn: true }));
                  if (!store.pin) setRoute({ name: "PIN_SETUP" });
                  else setRoute({ name: "HOME" });
                }}
              />
            ) : null}

            {route.name === "PIN_SETUP" ? (
              <PinSetupScreen
                strings={strings}
                onSavePin={(pin) => {
                  const next = { ...store, pin, failedAttempts: 0, lockedUntilMs: 0 };
                  setStore(next);
                  setRoute({ name: "HOME" });
                  if (next.isOnline) void runLiveSync(next);
                }}
              />
            ) : null}

            {route.name === "PIN_UNLOCK" ? (
              <PinUnlockScreen
                store={store}
                strings={strings}
                onUnlock={(pin) => {
                  if (store.lockedUntilMs > Date.now()) {
                    return { ok: false, error: "Locked for 15 minutes after 5 failed attempts." };
                  }
                  if (pin === store.pin) {
                    const next = { ...store, failedAttempts: 0, lockedUntilMs: 0 };
                    setStore(next);
                    setRoute({ name: "HOME" });
                    if (next.isOnline) void runLiveSync(next);
                    return { ok: true };
                  }
                  const nextFailed = store.failedAttempts + 1;
                  const lockUntil = nextFailed >= 5 ? Date.now() + 15 * 60_000 : 0;
                  setStore((s) => ({ ...s, failedAttempts: nextFailed, lockedUntilMs: lockUntil }));
                  return { ok: false, error: `Incorrect PIN (${nextFailed}/5 attempts).` };
                }}
                onResetPin={() => {
                  setStore((s) => ({ ...s, pin: undefined, loggedIn: false }));
                  setRoute({ name: "LOGIN" });
                }}
              />
            ) : null}

            {route.name === "HOME" ? (
              <HomeDashboardScreen
                store={store}
                strings={strings}
                onToggleOnline={() => {
                  const nextOnline = !store.isOnline;
                  const updated = { ...store, isOnline: nextOnline };
                  setStore(updated);
                  if (nextOnline) void runLiveSync(updated);
                }}
                onOpenNotifications={() => setRoute({ name: "ALERTS" })}
                onOpenFollowUps={() => setRoute({ name: "FOLLOW_UPS" })}
                onOpenFamilies={() => setRoute({ name: "FAMILIES" })}
                onOpenVisits={() => setRoute({ name: "VISITS" })}
                onOpenSyncStatus={() => setRoute({ name: "SYNC_STATUS" })}
                onOpenPatient={(patientId) => setRoute({ name: "PATIENT", patientId })}
                onStartVisit={(patientId) => setRoute({ name: "NEW_VISIT", patientId })}
                onOpenAddFamily={() => setRoute({ name: "ADD_FAMILY" })}
                onOpenAddMember={(familyId) => setRoute({ name: "ADD_MEMBER", familyId })}
                onOpenReferrals={() => {
                  const crit = store.patients.find((p) => p.riskLevel === "CRITICAL");
                  if (crit) setRoute({ name: "REFERRAL", patientId: crit.id });
                  else setRoute({ name: "FOLLOW_UPS" });
                }}
              />
            ) : null}

            {route.name === "FAMILIES" ? (
              <FamiliesSearchScreen
                store={store}
                strings={strings}
                onOpenPatient={(patientId) => setRoute({ name: "PATIENT", patientId })}
                onStartVisit={(patientId) => setRoute({ name: "NEW_VISIT", patientId })}
                onOpenAddFamily={() => setRoute({ name: "ADD_FAMILY" })}
                onOpenAddMember={(familyId) => setRoute({ name: "ADD_MEMBER", familyId })}
              />
            ) : null}

            {route.name === "ADD_FAMILY" ? (
              <HouseholdRegistrationScreen
                store={store}
                strings={strings}
                onBack={() => setRoute({ name: "HOME" })}
                onRegister={registerHousehold}
                onOpenAddMember={(familyId) => setRoute({ name: "ADD_MEMBER", familyId })}
              />
            ) : null}

            {route.name === "ADD_MEMBER" ? (
              <AddMemberScreen
                household={store.families.find((f) => f.id === route.familyId)}
                strings={strings}
                onBack={() => setRoute({ name: "FAMILIES" })}
                onSaveMember={(input) => {
                  const created = addMember(input);
                  setRoute({ name: "PATIENT", patientId: created.id });
                  return created;
                }}
              />
            ) : null}

            {route.name === "PATIENT" ? (
              <PatientProfileScreen
                patient={store.patients.find((p) => p.id === route.patientId)}
                visits={store.visits.filter((v) => v.patientId === route.patientId)}
                store={store}
                strings={strings}
                onBack={() => setRoute({ name: "FAMILIES" })}
                onStartVisit={(patientId) => setRoute({ name: "NEW_VISIT", patientId })}
                onOpenReferral={(patientId) => setRoute({ name: "REFERRAL", patientId })}
              />
            ) : null}

            {route.name === "NEW_VISIT" ? (
              <DynamicHealthVisitWizard
                preselectedPatientId={route.patientId}
                store={store}
                strings={strings}
                onBack={() => setRoute({ name: "HOME" })}
                onSaveVisit={saveVisit}
                onVisitSaved={(visitId, patientId) =>
                  setRoute({ name: "RISK_RESULT", visitId, patientId })
                }
              />
            ) : null}

            {route.name === "RISK_RESULT" ? (
              <RiskResultScreen
                visit={store.visits.find((v) => v.id === route.visitId)}
                patient={store.patients.find((p) => p.id === route.patientId)}
                store={store}
                strings={strings}
                onBackHome={() => setRoute({ name: "HOME" })}
                onProceedToReferral={(patientId) => setRoute({ name: "REFERRAL", patientId })}
              />
            ) : null}

            {route.name === "REFERRAL" ? (
              <CriticalReferralScreen
                patient={store.patients.find((p) => p.id === route.patientId)}
                latestVisit={store.visits.find((v) => v.patientId === route.patientId)}
                store={store}
                strings={strings}
                onBack={() => setRoute({ name: "HOME" })}
                onMarkReferred={(patientId) =>
                  setStore((prev) => ({
                    ...prev,
                    patients: prev.patients.map((p) =>
                      p.id === patientId ? { ...p, referralStatus: "REFERRED" } : p
                    ),
                  }))
                }
              />
            ) : null}

            {route.name === "SYNC_STATUS" ? (
              <OfflineSyncStatusScreen
                store={store}
                strings={strings}
                isSyncing={isSyncing}
                syncMessage={syncMsg}
                onBack={() => setRoute({ name: "HOME" })}
                onToggleOnline={() => setStore((s) => ({ ...s, isOnline: !s.isOnline }))}
                onSyncNow={() => void runLiveSync(store)}
                onInspectActivity={(recordId) => setRoute({ name: "SYNC_ISSUE", recordId })}
              />
            ) : null}

            {route.name === "SYNC_ISSUE" ? (
              <SyncErrorRetryScreen
                item={store.syncQueue.find((q) => q.recordId === route.recordId)}
                strings={strings}
                onBack={() => setRoute({ name: "SYNC_STATUS" })}
                onRetryNow={() => void runLiveSync(store)}
              />
            ) : null}

            {route.name === "VISITS" ? (
              <VisitHistoryScreen
                store={store}
                strings={strings}
                onOpenPatient={(patientId) => setRoute({ name: "PATIENT", patientId })}
              />
            ) : null}

            {route.name === "ALERTS" ? (
              <AlertsInboxScreen
                store={store}
                strings={strings}
                onMarkRead={(id) =>
                  setStore((prev) => ({
                    ...prev,
                    advisories: prev.advisories.map((a) =>
                      a.id === id ? { ...a, isRead: true } : a
                    ),
                  }))
                }
                onOpenPatient={(patientId) => setRoute({ name: "PATIENT", patientId })}
              />
            ) : null}

            {route.name === "FOLLOW_UPS" ? (
              <FollowUpsScreen
                store={store}
                strings={strings}
                onBack={() => setRoute({ name: "HOME" })}
                onOpenPatient={(patientId) => setRoute({ name: "PATIENT", patientId })}
                onStartVisit={(patientId) => setRoute({ name: "NEW_VISIT", patientId })}
              />
            ) : null}

            {route.name === "PERFORMANCE" ? (
              <PerformanceScreen
                store={store}
                strings={strings}
                onBack={() => setRoute({ name: "PROFILE" })}
              />
            ) : null}

            {route.name === "PROFILE" ? (
              <ProfileSettingsScreen
                store={store}
                strings={strings}
                onLanguageSelect={(lang) => setStore((s) => ({ ...s, language: lang }))}
                onToggleVoice={() =>
                  setStore((s) => ({ ...s, voiceInputEnabled: !s.voiceInputEnabled }))
                }
                onOpenSyncStatus={() => setRoute({ name: "SYNC_STATUS" })}
                onOpenPerformance={() => setRoute({ name: "PERFORMANCE" })}
                onLockApp={() => setRoute({ name: "PIN_UNLOCK" })}
                onLogout={() => {
                  setStore((s) => ({ ...s, loggedIn: false }));
                  setRoute({ name: "LOGIN" });
                }}
                onResetDemo={() => {
                  const fresh = createInitialStore();
                  setStore(fresh);
                  setSyncMsg(null);
                  setRoute({ name: "SPLASH" });
                }}
              />
            ) : null}
            </div>
          </div>

          {snackbarText && showBottomNav ? (
            <div className="flutter-snackbar">
              <span>{snackbarText}</span>
              <button
                type="button"
                onClick={() => setSnackbarText(null)}
                style={{
                  border: "none",
                  background: "transparent",
                  color: "#7be0b4",
                  fontWeight: 700,
                  fontSize: 12,
                  cursor: "pointer",
                }}
              >
                OK
              </button>
            </div>
          ) : null}

          {/* Persistent Flutter Material 3 Bottom NavigationBar + Center FAB */}
          {showBottomNav ? (
            <div className="sw-bottom-nav-wrap">
              <button
                type="button"
                className={`sw-nav-item ${route.name === "HOME" ? "active" : ""}`}
                onClick={() => setRoute({ name: "HOME" })}
              >
                <span className="nav-icon-pill">
                  <Home size={18} />
                </span>
                <span>{strings.navHome}</span>
              </button>
              <button
                type="button"
                className={`sw-nav-item ${route.name === "FAMILIES" ? "active" : ""}`}
                onClick={() => setRoute({ name: "FAMILIES" })}
              >
                <span className="nav-icon-pill">
                  <Users size={18} />
                </span>
                <span>{strings.navFamilies}</span>
              </button>
              <div>
                <button
                  type="button"
                  className="sw-center-fab"
                  title={strings.newVisitFab}
                  onClick={() => setRoute({ name: "NEW_VISIT" })}
                >
                  <Plus size={24} />
                </button>
              </div>
              <button
                type="button"
                className={`sw-nav-item ${route.name === "VISITS" ? "active" : ""}`}
                onClick={() => setRoute({ name: "VISITS" })}
              >
                <span className="nav-icon-pill">
                  <ClipboardList size={18} />
                </span>
                <span>{strings.navVisits}</span>
              </button>
              <button
                type="button"
                className={`sw-nav-item ${route.name === "PROFILE" || route.name === "ALERTS" ? "active" : ""}`}
                onClick={() =>
                  setRoute(route.name === "PROFILE" ? { name: "ALERTS" } : { name: "PROFILE" })
                }
              >
                <span className="nav-icon-pill">
                  {route.name === "PROFILE" ? <Bell size={18} /> : <User size={18} />}
                </span>
                <span>{route.name === "PROFILE" ? strings.navAlerts : strings.navProfile}</span>
              </button>
            </div>
          ) : null}

          {/* Bottom Android Gesture Pill */}
          <div className={`android-gesture-bar ${route.name === "SPLASH" ? "splash-gesture" : ""}`}>
            <div className="android-gesture-pill" />
          </div>
        </div>
      </div>
    </div>
  );
};
