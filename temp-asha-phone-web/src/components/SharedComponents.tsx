import React from "react";
import { ArrowLeft, CheckCircle2, CloudOff, Clock, ShieldAlert, Wifi } from "lucide-react";
import type { RiskLevel, SyncStatus } from "../data/seedAndStore";
import type { AppLanguage, AppStrings } from "../data/strings";

export const LanguageTogglePill: React.FC<{
  language: AppLanguage;
  onSelect: (lang: AppLanguage) => void;
}> = ({ language, onSelect }) => (
  <div
    style={{
      display: "inline-flex",
      background: "#EDF2EC",
      borderRadius: 999,
      padding: 3,
      border: "1px solid #E4EBE7",
    }}
  >
    {(["en", "hi"] as AppLanguage[]).map((lang) => {
      const active = language === lang;
      return (
        <button
          key={lang}
          type="button"
          onClick={() => onSelect(lang)}
          style={{
            border: "none",
            borderRadius: 999,
            padding: "4px 10px",
            fontSize: 11,
            fontWeight: 700,
            cursor: "pointer",
            background: active ? "#16865B" : "transparent",
            color: active ? "#FFFFFF" : "#434844",
          }}
        >
          {lang === "en" ? "EN" : "हिंदी"}
        </button>
      );
    })}
  </div>
);

export const NetworkStatusChip: React.FC<{
  isOnline: boolean;
  onToggle: () => void;
  strings: AppStrings;
}> = ({ isOnline, onToggle, strings }) => (
  <button
    type="button"
    onClick={onToggle}
    style={{
      display: "inline-flex",
      alignItems: "center",
      gap: 5,
      borderRadius: 999,
      padding: "5px 10px",
      border: `1px solid ${isOnline ? "#16865B" : "#F2A900"}`,
      background: isOnline ? "#E7F6EE" : "#FFF6DB",
      color: isOnline ? "#116746" : "#4D3400",
      fontSize: 11,
      fontWeight: 700,
      cursor: "pointer",
    }}
    title="Tap to toggle Offline / Online simulation"
  >
    {isOnline ? <Wifi size={13} /> : <CloudOff size={13} />}
    <span>{isOnline ? strings.onlineMode : strings.offlineMode}</span>
  </button>
);

export const RiskBadge: React.FC<{
  riskLevel: RiskLevel;
  language: AppLanguage;
}> = ({ riskLevel, language }) => {
  const styles =
    riskLevel === "CRITICAL"
      ? { bg: "#FFEDEA", fg: "#690005", border: "#D93636", text: language === "hi" ? "गंभीर (RED)" : "CRITICAL" }
      : riskLevel === "WARNING"
        ? { bg: "#FFF6DB", fg: "#4D3400", border: "#F2A900", text: language === "hi" ? "चेतावनी" : "WARNING" }
        : { bg: "#E7F6EE", fg: "#003823", border: "#16865B", text: language === "hi" ? "सामान्य" : "NORMAL" };

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        borderRadius: 999,
        padding: "3px 9px",
        fontSize: 10.5,
        fontWeight: 800,
        background: styles.bg,
        color: styles.fg,
        border: `1px solid ${styles.border}`,
      }}
    >
      {riskLevel === "CRITICAL" ? <ShieldAlert size={11} /> : null}
      {styles.text}
    </span>
  );
};

export const SyncPill: React.FC<{ status: SyncStatus }> = ({ status }) => {
  const cfg =
    status === "SYNCED"
      ? { bg: "#E7F6EE", fg: "#116746", label: "Synced", Icon: CheckCircle2 }
      : status === "SYNC_FAILED"
        ? { bg: "#FFEDEA", fg: "#D93636", label: "Sync Failed", Icon: ShieldAlert }
        : { bg: "#FFF6DB", fg: "#4D3400", label: "Pending Sync", Icon: Clock };

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 4,
        borderRadius: 999,
        padding: "3px 9px",
        fontSize: 10.5,
        fontWeight: 700,
        background: cfg.bg,
        color: cfg.fg,
      }}
    >
      <cfg.Icon size={11} />
      {cfg.label}
    </span>
  );
};

export const ScreenTopBar: React.FC<{
  title: string;
  onBack?: () => void;
  trailing?: React.ReactNode;
}> = ({ title, onBack, trailing }) => (
  <div className="sw-topbar">
    <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
      {onBack ? (
        <button
          type="button"
          onClick={onBack}
          style={{
            width: 34,
            height: 34,
            borderRadius: 999,
            border: "none",
            background: "#F6F8F7",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            color: "#182C25",
          }}
        >
          <ArrowLeft size={18} />
        </button>
      ) : null}
      <h2
        style={{
          margin: 0,
          fontSize: 16,
          fontWeight: 800,
          color: "#182C25",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
      >
        {title}
      </h2>
    </div>
    {trailing ? <div>{trailing}</div> : null}
  </div>
);

export const MedicalDisclaimerCard: React.FC<{ text: string }> = ({ text }) => (
  <div
    style={{
      borderRadius: 14,
      background: "#EDF2EC",
      border: "1px solid #E4EBE7",
      padding: "10px 12px",
      fontSize: 11.5,
      color: "#434844",
      lineHeight: 1.45,
    }}
  >
    {text}
  </div>
);
