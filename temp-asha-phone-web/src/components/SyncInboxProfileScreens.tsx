import React, { useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Bell,
  ChevronRight,
  CloudCog,
  HelpCircle,
  KeyRound,
  Languages,
  Lock,
  LogOut,
  Mic,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import type { AppLocalStore, SyncActivityItem } from "../data/seedAndStore";
import type { AppLanguage, AppStrings } from "../data/strings";
import { LanguageTogglePill, NetworkStatusChip, RiskBadge, ScreenTopBar, SyncPill } from "./SharedComponents";

export const OfflineSyncStatusScreen: React.FC<{
  store: AppLocalStore;
  strings: AppStrings;
  isSyncing: boolean;
  syncMessage: string | null;
  onBack: () => void;
  onToggleOnline: () => void;
  onSyncNow: () => void;
  onInspectActivity: (recordId: string) => void;
}> = ({ store, strings, isSyncing, syncMessage, onBack, onToggleOnline, onSyncNow, onInspectActivity }) => {
  const pendingCount = store.syncQueue.filter((i) => i.status === "PENDING_SYNC").length;
  const syncedCount = store.syncQueue.filter((i) => i.status === "SYNCED").length;
  const failedCount = store.syncQueue.filter((i) => i.status === "SYNC_FAILED").length;

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <ScreenTopBar
        title={strings.syncStatusTitle}
        onBack={onBack}
        trailing={<NetworkStatusChip isOnline={store.isOnline} onToggle={onToggleOnline} strings={strings} />}
      />

      <div className="screen-scroll" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="sw-card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <img
            src="/drawables/illustration_sync_hero.png"
            alt="Offline device sync illustration"
            style={{ width: "100%", height: 145, objectFit: "cover", borderRadius: 14 }}
          />
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <div style={{ fontSize: 15, fontWeight: 800 }}>
                {pendingCount + failedCount} Records Waiting
              </div>
              <div style={{ fontSize: 12, color: "#434844" }}>
                Last synced: {store.lastSyncedAt.slice(11, 16)} UTC
              </div>
            </div>
            <CloudCog size={24} color="#116746" />
          </div>

          <div style={{ borderRadius: 12, background: "#E7F6EE", padding: 10, fontSize: 12, color: "#182C25" }}>
            Your saved records remain safely on this device until server confirmation is received.
          </div>

          {syncMessage ? (
            <div style={{ borderRadius: 12, background: "#F6F8F7", border: "1px solid #E4EBE7", padding: 9, fontSize: 12, fontWeight: 700, color: "#116746" }}>
              {syncMessage}
            </div>
          ) : null}
        </div>

        {/* 3 Status Summary Cards */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
          <MetricBox value={pendingCount} label="Pending" color="#4D3400" />
          <MetricBox value={syncedCount} label="Synced" color="#116746" />
          <MetricBox value={failedCount} label="Failed" color="#D93636" />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <button type="button" className="sw-btn-primary" disabled={isSyncing} onClick={onSyncNow}>
            <RefreshCw size={15} /> {isSyncing ? "Syncing..." : strings.syncNow}
          </button>
          <button
            type="button"
            className="sw-btn-secondary"
            onClick={() => {
              const failed = store.syncQueue.find((a) => a.status === "SYNC_FAILED");
              if (failed) onInspectActivity(failed.recordId);
              else onSyncNow();
            }}
          >
            {strings.retryFailed}
          </button>
        </div>

        <div style={{ fontSize: 15, fontWeight: 800 }}>Sync Activity</div>
        {store.syncQueue.map((item) => (
          <div
            key={item.id}
            onClick={() => onInspectActivity(item.recordId)}
            className={`sw-card clickable ${item.status === "SYNC_FAILED" ? "critical" : ""}`}
            style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}
          >
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 13.5, fontWeight: 800 }}>{item.title}</div>
              <div style={{ fontSize: 11.5, color: "#434844" }}>
                {item.updatedAt.slice(11, 16)} • {item.subtitle}
              </div>
            </div>
            <SyncPill status={item.status} />
          </div>
        ))}
      </div>
    </div>
  );
};

const MetricBox: React.FC<{ value: number; label: string; color: string }> = ({ value, label, color }) => (
  <div className="sw-card" style={{ padding: 10, textAlign: "center" }}>
    <div className="tabular-num" style={{ fontSize: 20, fontWeight: 800, color }}>{value}</div>
    <div style={{ fontSize: 11, color: "#434844", fontWeight: 700 }}>{label}</div>
  </div>
);

export const SyncErrorRetryScreen: React.FC<{
  item: SyncActivityItem | undefined;
  strings: AppStrings;
  onBack: () => void;
  onRetryNow: (recordId: string) => void;
}> = ({ item, strings, onBack, onRetryNow }) => (
  <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
    <ScreenTopBar title={strings.syncIssueTitle} onBack={onBack} />
    <div className="screen-scroll" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 12 }}>
      <div className="sw-card critical" style={{ background: "#FFEDEA", display: "flex", flexDirection: "column", gap: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, color: "#D93636", fontWeight: 800, fontSize: 14 }}>
          <AlertTriangle size={18} />
          <span>Sync Issue • Saved Locally</span>
        </div>
        <div style={{ fontSize: 15, fontWeight: 800 }}>{item?.title ?? "Queued Record"}</div>
        <div style={{ fontSize: 12, color: "#690005" }}>
          {item?.errorMessage ?? "Connection interrupted before server acknowledgment."}
        </div>
      </div>

      <div className="sw-card" style={{ background: "#E7F6EE", borderColor: "#16865B" }}>
        <div style={{ fontSize: 13.5, fontWeight: 800, color: "#116746" }}>No Data Lost</div>
        <div style={{ fontSize: 12, color: "#182C25", marginTop: 4 }}>
          Patient screening data uses idempotent client UUIDs and retries cleanly when the server responds.
        </div>
      </div>

      {item ? (
        <button
          type="button"
          className="sw-btn-primary"
          onClick={() => {
            onRetryNow(item.recordId);
            onBack();
          }}
        >
          <RefreshCw size={16} /> {strings.retryUploadNow}
        </button>
      ) : null}
    </div>
  </div>
);

export const VisitHistoryScreen: React.FC<{
  store: AppLocalStore;
  strings: AppStrings;
  onOpenPatient: (id: string) => void;
}> = ({ store, strings, onOpenPatient }) => (
  <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
    <ScreenTopBar title={strings.visitHistoryTitle} />
    <div className="screen-scroll" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
      {store.visits.map((v) => (
        <div key={v.id} onClick={() => onOpenPatient(v.patientId)} className={`sw-card clickable ${v.riskLevel === "CRITICAL" ? "critical" : ""}`} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 14, fontWeight: 800 }}>{v.patientName}</span>
            <RiskBadge riskLevel={v.riskLevel} language={store.language} />
          </div>
          <div style={{ fontSize: 12, color: "#116746", fontWeight: 700 }}>{v.visitType}</div>
          <div style={{ fontSize: 12, color: "#434844" }}>
            {v.riskReasons.join(" • ") || "Vitals normal"}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 11, color: "#718078" }}>{v.recordedAt.slice(0, 16).replace("T", " ")}</span>
            <SyncPill status={v.syncStatus} />
          </div>
        </div>
      ))}
    </div>
  </div>
);

export const AlertsInboxScreen: React.FC<{
  store: AppLocalStore;
  strings: AppStrings;
  onMarkRead: (id: string) => void;
  onOpenPatient: (id: string) => void;
}> = ({ store, strings, onMarkRead, onOpenPatient }) => (
  <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
    <ScreenTopBar title={strings.alertsAdvisoriesTitle} />
    <div className="screen-scroll" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
      {store.advisories.map((adv) => (
        <div
          key={adv.id}
          onClick={() => {
            onMarkRead(adv.id);
            if (adv.patientId) onOpenPatient(adv.patientId);
          }}
          className={`sw-card clickable ${adv.isHighPriority ? "critical" : ""}`}
          style={{ display: "flex", flexDirection: "column", gap: 6 }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 11, fontWeight: 800, color: adv.type === "DOCTOR_ADVICE" ? "#116746" : "#4D3400" }}>
              {adv.type === "DOCTOR_ADVICE" ? "DOCTOR ADVICE" : "SUPERVISOR ADVISORY"}
            </span>
            {!adv.isRead ? (
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#D93636" }} />
            ) : null}
          </div>
          <div style={{ fontSize: 14, fontWeight: 800 }}>{store.language === "hi" ? adv.titleHi : adv.title}</div>
          <div style={{ fontSize: 12.5, color: "#434844" }}>{store.language === "hi" ? adv.messageHi : adv.message}</div>
          <div style={{ fontSize: 11, color: "#718078" }}>{adv.authorName} • {adv.villageName}</div>
        </div>
      ))}
    </div>
  </div>
);

export const FollowUpsScreen: React.FC<{
  store: AppLocalStore;
  strings: AppStrings;
  onBack: () => void;
  onOpenPatient: (id: string) => void;
  onStartVisit: (patientId: string) => void;
}> = ({ store, strings, onBack, onOpenPatient, onStartVisit }) => (
  <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
    <ScreenTopBar title={strings.followUpRemindersTitle} onBack={onBack} />
    <div className="screen-scroll" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
      {store.patients.map((p) => (
        <div key={p.id} onClick={() => onOpenPatient(p.id)} className={`sw-card clickable ${p.riskLevel === "CRITICAL" ? "critical" : ""}`} style={{ display: "flex", flexDirection: "column", gap: 7 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 14, fontWeight: 800 }}>{p.fullName} • {p.ageYears}{p.gender}</span>
            <RiskBadge riskLevel={p.riskLevel} language={store.language} />
          </div>
          <div style={{ fontSize: 12, color: "#434844" }}>Note: {p.followUpNote ?? "Scheduled screening"}</div>
          <button
            type="button"
            className="sw-btn-primary"
            style={{ minHeight: 38, fontSize: 13 }}
            onClick={(e) => {
              e.stopPropagation();
              onStartVisit(p.id);
            }}
          >
            {strings.startVisit}
          </button>
        </div>
      ))}
    </div>
  </div>
);

export const PerformanceScreen: React.FC<{
  store: AppLocalStore;
  strings: AppStrings;
  onBack: () => void;
}> = ({ store, strings, onBack }) => {
  const days = [
    { d: "Mon", c: 2 },
    { d: "Tue", c: 3 },
    { d: "Wed", c: 1 },
    { d: "Thu", c: 4 },
    { d: "Fri", c: 2 },
    { d: "Sat", c: 3 },
    { d: "Sun", c: store.visits.length },
  ];
  const maxC = Math.max(...days.map((x) => x.c), 1);

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <ScreenTopBar title={strings.myWorkSummaryTitle} onBack={onBack} />
      <div className="screen-scroll" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="sw-card" style={{ background: "#E7F6EE", borderColor: "#16865B" }}>
          <div style={{ fontSize: 14, fontWeight: 800 }}>Steady care in {store.user.villageName}</div>
          <div style={{ fontSize: 12, color: "#116746", marginTop: 3 }}>
            {store.families.length} families reached offline & online cleanly.
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <MetricBox value={store.visits.length} label="Visits Recorded" color="#116746" />
          <MetricBox value={store.families.length} label="Households" color="#182C25" />
        </div>

        <div className="sw-card">
          <div style={{ fontSize: 13.5, fontWeight: 800, marginBottom: 10 }}>Daily Visits (Last 7 Days)</div>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 8, height: 105 }}>
            {days.map((x) => (
              <div key={x.d} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                <div
                  style={{
                    width: "100%",
                    height: Math.max(14, (x.c / maxC) * 78),
                    borderRadius: "8px 8px 0 0",
                    background: "#16865B",
                  }}
                />
                <span style={{ fontSize: 10.5, color: "#434844", fontWeight: 700 }}>{x.d}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const ProfileSettingsScreen: React.FC<{
  store: AppLocalStore;
  strings: AppStrings;
  onLanguageSelect: (lang: AppLanguage) => void;
  onToggleVoice: () => void;
  onOpenSyncStatus: () => void;
  onOpenPerformance: () => void;
  onLockApp: () => void;
  onLogout: () => void;
  onResetDemo: () => void;
}> = ({
  store,
  strings,
  onLanguageSelect,
  onToggleVoice,
  onOpenSyncStatus,
  onOpenPerformance,
  onLockApp,
  onLogout,
  onResetDemo,
}) => {
  const [infoModal, setInfoModal] = useState<string | null>(null);

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <div style={{ background: "#FFFFFF", borderBottom: "1px solid #E4EBE7", padding: "12px 14px", display: "flex", alignItems: "center", gap: 11 }}>
        <img
          src="/drawables/avatar_asha_meena.png"
          alt={store.user.fullName}
          style={{ width: 52, height: 52, borderRadius: "50%", objectFit: "cover", border: "2px solid #16865B" }}
        />
        <div>
          <div style={{ fontSize: 15.5, fontWeight: 800 }}>{store.user.fullName}</div>
          <div style={{ fontSize: 12, color: "#434844" }}>
            {store.user.role} Worker • {store.user.villageName}
          </div>
          <div style={{ fontSize: 11.5, color: "#116746", fontWeight: 700 }}>{store.user.phcName}</div>
        </div>
      </div>

      <div className="screen-scroll" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="sw-card" style={{ padding: 0, overflow: "hidden" }}>
          <div style={{ padding: "12px 14px", display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #E4EBE7" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
              <Languages size={18} color="#116746" />
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 700 }}>App Language</div>
                <div style={{ fontSize: 11.5, color: "#434844" }}>English / हिंदी</div>
              </div>
            </div>
            <LanguageTogglePill language={store.language} onSelect={onLanguageSelect} />
          </div>

          <div style={{ padding: "12px 14px", display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #E4EBE7" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
              <KeyRound size={18} color="#116746" />
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 700 }}>Offline PIN</div>
                <div style={{ fontSize: 11.5, color: "#434844" }}>4-digit protection active</div>
              </div>
            </div>
          </div>

          <div style={{ padding: "12px 14px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
              <Mic size={18} color="#116746" />
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 700 }}>Voice Input</div>
                <div style={{ fontSize: 11.5, color: "#434844" }}>Hindi & English notes</div>
              </div>
            </div>
            <input type="checkbox" checked={store.voiceInputEnabled} onChange={onToggleVoice} />
          </div>
        </div>

        <div className="sw-card" style={{ padding: 0, overflow: "hidden" }}>
          <SettingsRow icon={<BarChart3 size={18} color="#116746" />} title={strings.myWorkSummaryTitle} subtitle={`${store.visits.length} visits recorded`} onClick={onOpenPerformance} />
          <SettingsRow icon={<RefreshCw size={18} color="#116746" />} title="Sync Queue & Status" subtitle="Connected to localhost :4000" onClick={onOpenSyncStatus} />
          <SettingsRow icon={<ShieldCheck size={18} color="#116746" />} title="Privacy & Security" subtitle="On-device rules • UUID sync" onClick={() => setInfoModal("Privacy & Security")} />
          <SettingsRow icon={<HelpCircle size={18} color="#116746" />} title="Help & Support" subtitle={`${store.user.phcName} • ${store.user.phcPhone}`} onClick={() => setInfoModal("Help & Support")} />
        </div>

        <button type="button" className="sw-btn-secondary" onClick={onLockApp}>
          <Lock size={16} /> {strings.lockAppLabel}
        </button>

        <button type="button" className="sw-btn-secondary" onClick={onResetDemo}>
          <RotateCcw size={16} /> Reset Local Demo Data & Replay Intro
        </button>

        <button
          type="button"
          onClick={onLogout}
          style={{
            width: "100%",
            minHeight: 46,
            borderRadius: 16,
            border: "none",
            background: "#FFEDEA",
            color: "#690005",
            fontSize: 14,
            fontWeight: 700,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            cursor: "pointer",
          }}
        >
          <LogOut size={16} /> {strings.logoutLabel}
        </button>
      </div>

      {infoModal ? (
        <div className="phone-dialog-backdrop" onClick={() => setInfoModal(null)}>
          <div className="phone-dialog-card" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: "0 0 8px", fontSize: 16 }}>{infoModal}</h3>
            <p style={{ margin: "0 0 14px", fontSize: 12.5, color: "#434844", lineHeight: 1.5 }}>
              {infoModal === "Privacy & Security"
                ? "Health records use client-generated UUIDs, enforce PHC/village isolation on PostgreSQL RLS, and never send identifiable PII to Gemini."
                : `PHC Desk: ${store.user.phcName} (${store.user.phcPhone})`}
            </p>
            <button type="button" className="sw-btn-primary" onClick={() => setInfoModal(null)}>
              Close
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
};

const SettingsRow: React.FC<{
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  onClick: () => void;
}> = ({ icon, title, subtitle, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    style={{
      width: "100%",
      border: "none",
      borderBottom: "1px solid #E4EBE7",
      background: "#FFFFFF",
      padding: "12px 14px",
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      textAlign: "left",
      cursor: "pointer",
    }}
  >
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      {icon}
      <div>
        <div style={{ fontSize: 13.5, fontWeight: 700, color: "#182C25" }}>{title}</div>
        <div style={{ fontSize: 11.5, color: "#434844" }}>{subtitle}</div>
      </div>
    </div>
    <ChevronRight size={16} color="#718078" />
  </button>
);
