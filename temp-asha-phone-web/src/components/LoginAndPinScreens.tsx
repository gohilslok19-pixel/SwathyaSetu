import React, { useState } from "react";
import { CloudOff, Delete, Eye, EyeOff, Lock, PersonStanding, Verified, AlertTriangle } from "lucide-react";
import type { AppLanguage, AppStrings } from "../data/strings";
import type { AppLocalStore } from "../data/seedAndStore";
import { LanguageTogglePill } from "./SharedComponents";

export const LoginScreen: React.FC<{
  store: AppLocalStore;
  strings: AppStrings;
  onLanguageSelect: (lang: AppLanguage) => void;
  onLoginSuccess: () => void;
}> = ({ store, strings, onLanguageSelect, onLoginSuccess }) => {
  const [workerId, setWorkerId] = useState("asha.kavita@swasthsetu.demo");
  const [password, setPassword] = useState("DemoAsha#2026");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showForgot, setShowForgot] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!workerId.trim() || password.trim().length < 4) {
      setErrorMsg("Please enter your Worker ID / Email and password.");
      return;
    }
    setErrorMsg(null);
    onLoginSuccess();
  };

  return (
    <div className="screen-scroll" style={{ padding: "14px 14px 20px", display: "flex", flexDirection: "column", gap: 14 }}>
      {/* Top Brand Header + Language Switch */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: 12,
              background: "#FFFFFF",
              border: "1px solid #E4EBE7",
              padding: 4,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <img
              src="/drawables/swasthyasetu_emblem_logo.png"
              alt="SwasthSetu Logo"
              style={{ width: "100%", height: "100%", objectFit: "contain" }}
            />
          </div>
          <span style={{ fontSize: 18, fontWeight: 800, color: "#182C25" }}>SwasthSetu</span>
        </div>

        <LanguageTogglePill language={store.language} onSelect={onLanguageSelect} />
      </div>

      {/* Main Login Card matching AuthScreens.kt */}
      <form onSubmit={handleSubmit} className="sw-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <img
          src="/drawables/illustration_login_hero.png"
          alt="ASHA worker visiting rural family"
          style={{
            width: "100%",
            height: 158,
            objectFit: "cover",
            borderRadius: 14,
          }}
        />

        <div>
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: "#182C25" }}>{strings.welcomeTitle}</h1>
          <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "#434844" }}>{strings.welcomeSub}</p>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
          <label style={{ fontSize: 12, fontWeight: 700, color: "#182C25" }}>{strings.workerIdLabel}</label>
          <div style={{ position: "relative" }}>
            <PersonStanding size={16} color="#718078" style={{ position: "absolute", left: 12, top: 13 }} />
            <input
              className="sw-input"
              style={{ paddingLeft: 36 }}
              value={workerId}
              onChange={(e) => {
                setWorkerId(e.target.value);
                setErrorMsg(null);
              }}
              placeholder="asha.kavita@swasthsetu.demo"
            />
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
          <label style={{ fontSize: 12, fontWeight: 700, color: "#182C25" }}>{strings.passwordLabel}</label>
          <div style={{ position: "relative" }}>
            <Lock size={15} color="#718078" style={{ position: "absolute", left: 12, top: 13 }} />
            <input
              className="sw-input"
              style={{ paddingLeft: 36, paddingRight: 40 }}
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setErrorMsg(null);
              }}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              style={{
                position: "absolute",
                right: 10,
                top: 9,
                border: "none",
                background: "transparent",
                cursor: "pointer",
                color: "#718078",
              }}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 12 }}>
          <button
            type="button"
            onClick={() => {
              setWorkerId("asha.kavita@swasthsetu.demo");
              setPassword("DemoAsha#2026");
              setErrorMsg(null);
            }}
            style={{ border: "none", background: "transparent", color: "#16865B", fontWeight: 700, cursor: "pointer" }}
          >
            Demo Fill
          </button>
          <button
            type="button"
            onClick={() => setShowForgot(true)}
            style={{ border: "none", background: "transparent", color: "#116746", fontWeight: 700, cursor: "pointer" }}
          >
            {strings.forgotPassword}
          </button>
        </div>

        {errorMsg ? (
          <div style={{ background: "#FFEDEA", color: "#690005", padding: "9px 12px", borderRadius: 12, fontSize: 12 }}>
            {errorMsg}
          </div>
        ) : null}

        <button type="submit" className="sw-btn-primary">
          {strings.loginButton}
        </button>

        <button
          type="button"
          onClick={() => {
            setWorkerId("asha.kavita@swasthsetu.demo");
            setPassword("DemoAsha#2026");
            onLoginSuccess();
          }}
          className="sw-btn-secondary"
        >
          {strings.fillDemoButton}
        </button>
      </form>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontSize: 11.5, color: "#718078" }}>
        <Verified size={14} color="#16865B" />
        <span>{strings.encryptedFooter}</span>
      </div>

      {showForgot ? (
        <div className="phone-dialog-backdrop" onClick={() => setShowForgot(false)}>
          <div className="phone-dialog-card" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: "0 0 8px", fontSize: 16 }}>Password Assistance</h3>
            <p style={{ margin: "0 0 14px", fontSize: 13, color: "#434844" }}>
              Contact PHC Devpur Block Supervisor to reset your ASHA password. For demo testing, tap Demo Fill.
            </p>
            <button type="button" className="sw-btn-primary" onClick={() => setShowForgot(false)}>
              OK
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export const PinSetupScreen: React.FC<{
  strings: AppStrings;
  onSavePin: (pin: string) => void;
}> = ({ strings, onSavePin }) => {
  const [pin, setPin] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const pushDigit = (d: string) => {
    if (pin.length < 4) {
      setPin((p) => p + d);
      setErr(null);
    }
  };

  return (
    <div className="screen-scroll" style={{ padding: "20px 18px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between", gap: 14 }}>
      <div style={{ textAlign: "center", marginTop: 10 }}>
        <div style={{ width: 56, height: 56, borderRadius: "50%", background: "#E7F6EE", margin: "0 auto 12px", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Lock size={24} color="#116746" />
        </div>
        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>{strings.setupPinTitle}</h2>
        <p style={{ margin: "6px 0 0", fontSize: 12.5, color: "#434844" }}>{strings.setupPinSub}</p>
      </div>

      {/* 4-dot PIN display */}
      <div style={{ display: "flex", gap: 14 }}>
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            style={{
              width: 18,
              height: 18,
              borderRadius: "50%",
              background: idx < pin.length ? "#16865B" : "#EDF2EC",
              border: `2px solid ${idx < pin.length ? "#16865B" : "#D0DBD4"}`,
            }}
          />
        ))}
      </div>

      {err ? <div style={{ fontSize: 12, color: "#D93636", fontWeight: 700 }}>{err}</div> : null}

      <PinKeypad
        onDigit={pushDigit}
        onBackspace={() => setPin((p) => p.slice(0, -1))}
      />

      <button
        type="button"
        className="sw-btn-primary"
        onClick={() => {
          if (pin.length !== 4) {
            setErr("Enter exactly 4 numeric digits.");
            return;
          }
          onSavePin(pin);
        }}
      >
        {strings.savePinContinue}
      </button>
    </div>
  );
};

export const PinUnlockScreen: React.FC<{
  store: AppLocalStore;
  strings: AppStrings;
  onUnlock: (pin: string) => { ok: boolean; error?: string };
  onResetPin: () => void;
}> = ({ store, strings, onUnlock, onResetPin }) => {
  const [entered, setEntered] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [previewLockWarning, setPreviewLockWarning] = useState(false);

  const tryPin = (candidate: string) => {
    const res = onUnlock(candidate);
    if (!res.ok) {
      setEntered("");
      setErr(res.error ?? "Incorrect PIN");
    }
  };

  const pushDigit = (d: string) => {
    if (entered.length >= 4) return;
    const next = entered + d;
    setEntered(next);
    setErr(null);
    if (next.length === 4) {
      setTimeout(() => tryPin(next), 120);
    }
  };

  return (
    <div className="screen-scroll" style={{ padding: "14px 16px 20px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
      <div style={{ width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, borderRadius: 999, background: "#FFF6DB", color: "#4D3400", padding: "5px 10px", fontSize: 11, fontWeight: 700 }}>
          <CloudOff size={13} /> {strings.offlineMode}
        </span>
        <button
          type="button"
          onClick={() => setPreviewLockWarning((v) => !v)}
          style={{ borderRadius: 999, border: "1px solid #E4EBE7", background: "#FFFFFF", padding: "5px 10px", fontSize: 11, fontWeight: 600, color: "#434844", cursor: "pointer" }}
        >
          Preview Lock Warning
        </button>
      </div>

      <div style={{ textAlign: "center" }}>
        <img
          src="/drawables/avatar_asha_meena.png"
          alt={store.user.fullName}
          style={{ width: 68, height: 68, borderRadius: "50%", objectFit: "cover", border: "2px solid #16865B" }}
        />
        <div style={{ marginTop: 6, fontSize: 12.5, fontWeight: 700, color: "#182C25" }}>
          {store.user.fullName} • {store.user.villageName}
        </div>
        <h2 style={{ margin: "4px 0 0", fontSize: 19, fontWeight: 800 }}>{strings.enterPinTitle}</h2>
      </div>

      {previewLockWarning || err ? (
        <div
          style={{
            width: "100%",
            borderRadius: 14,
            background: err ? "#FFEDEA" : "#FFF6DB",
            border: `1px solid ${err ? "#D93636" : "#F2A900"}`,
            padding: "9px 12px",
            display: "flex",
            alignItems: "center",
            gap: 8,
            fontSize: 12,
            color: err ? "#690005" : "#4D3400",
          }}
        >
          <AlertTriangle size={16} />
          <span>{err ?? "Demo Security Preview: 3 failed attempts trigger warning; 5 trigger 15-min lockout."}</span>
        </div>
      ) : null}

      <div style={{ display: "flex", gap: 14 }}>
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            style={{
              width: 18,
              height: 18,
              borderRadius: "50%",
              background: idx < entered.length ? "#16865B" : "#EDF2EC",
              border: `2px solid ${idx < entered.length ? "#16865B" : "#D0DBD4"}`,
            }}
          />
        ))}
      </div>

      <PinKeypad onDigit={pushDigit} onBackspace={() => setEntered((p) => p.slice(0, -1))} />

      <div style={{ width: "100%", display: "flex", justifyContent: "space-between", fontSize: 12 }}>
        <button
          type="button"
          onClick={onResetPin}
          style={{ border: "none", background: "transparent", color: "#116746", fontWeight: 700, cursor: "pointer" }}
        >
          {strings.forgotPin} Reset PIN
        </button>
        <span style={{ color: "#718078", fontSize: 11 }}>Stored PIN: ••••</span>
      </div>
    </div>
  );
};

const PinKeypad: React.FC<{
  onDigit: (d: string) => void;
  onBackspace: () => void;
}> = ({ onDigit, onBackspace }) => {
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "DEL"];
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 68px)", gap: 10, justifyContent: "center" }}>
      {keys.map((k, idx) =>
        k === "" ? (
          <div key={idx} />
        ) : k === "DEL" ? (
          <button
            key={idx}
            type="button"
            onClick={onBackspace}
            style={{
              height: 54,
              borderRadius: 16,
              border: "1px solid #E4EBE7",
              background: "#FFFFFF",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              color: "#434844",
            }}
          >
            <Delete size={19} />
          </button>
        ) : (
          <button
            key={idx}
            type="button"
            onClick={() => onDigit(k)}
            className="tabular-num"
            style={{
              height: 54,
              borderRadius: 16,
              border: "1px solid #E4EBE7",
              background: "#FFFFFF",
              fontSize: 20,
              fontWeight: 700,
              color: "#182C25",
              cursor: "pointer",
            }}
          >
            {k}
          </button>
        )
      )}
    </div>
  );
};
