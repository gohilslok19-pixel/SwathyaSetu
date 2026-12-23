import React, { useMemo, useState } from "react";
import {
  Activity,
  Bell,
  CalendarClock,
  ChevronRight,
  Home,
  RefreshCw,
  Search,
  ShieldAlert,
  Stethoscope,
  UserPlus,
  Users,
} from "lucide-react";
import type { AppLocalStore, HealthVisit, Household, Patient } from "../data/seedAndStore";
import type { AppStrings } from "../data/strings";
import { NetworkStatusChip, RiskBadge, ScreenTopBar, SyncPill } from "./SharedComponents";

export const HomeDashboardScreen: React.FC<{
  store: AppLocalStore;
  strings: AppStrings;
  onToggleOnline: () => void;
  onOpenNotifications: () => void;
  onOpenFollowUps: () => void;
  onOpenFamilies: () => void;
  onOpenVisits: () => void;
  onOpenSyncStatus: () => void;
  onOpenPatient: (id: string) => void;
  onStartVisit: (patientId?: string) => void;
  onOpenAddFamily: () => void;
  onOpenAddMember: (familyId: string) => void;
  onOpenReferrals: () => void;
}> = ({
  store,
  strings,
  onToggleOnline,
  onOpenNotifications,
  onOpenFollowUps,
  onOpenFamilies,
  onOpenVisits,
  onOpenSyncStatus,
  onOpenPatient,
  onStartVisit,
  onOpenAddFamily,
  onOpenAddMember,
  onOpenReferrals,
}) => {
  const highRiskPatients = store.patients.filter((p) => p.riskLevel !== "NORMAL");
  const pendingCount = store.syncQueue.filter(
    (s) => s.status === "PENDING_SYNC" || s.status === "SYNC_FAILED"
  ).length;
  const unreadAlerts = store.advisories.filter((a) => !a.isRead).length;
  const latestDoctor = store.advisories.find((a) => a.type === "DOCTOR_ADVICE");

  const todayLabel = useMemo(
    () =>
      new Date().toLocaleDateString("en-IN", {
        weekday: "short",
        day: "2-digit",
        month: "short",
      }),
    []
  );

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      {/* Top Welcome Header */}
      <div
        style={{
          background: "#FFFFFF",
          borderBottom: "1px solid #E4EBE7",
          padding: "10px 14px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 9, minWidth: 0 }}>
          <img
            src="/drawables/avatar_asha_meena.png"
            alt={store.user.fullName}
            style={{
              width: 40,
              height: 40,
              borderRadius: "50%",
              objectFit: "cover",
              border: "2px solid #16865B",
              flexShrink: 0,
            }}
          />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 14.5, fontWeight: 800, color: "#182C25" }}>
              {strings.namasteGreeting}, {store.user.fullName.split(" ")[0]}
            </div>
            <div style={{ fontSize: 11.5, color: "#434844", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {store.user.villageName} • {todayLabel}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <NetworkStatusChip isOnline={store.isOnline} onToggle={onToggleOnline} strings={strings} />
          <button
            type="button"
            onClick={onOpenNotifications}
            style={{
              position: "relative",
              width: 36,
              height: 36,
              borderRadius: "50%",
              border: "none",
              background: "#F6F8F7",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
          >
            <Bell size={17} color="#182C25" />
            {unreadAlerts > 0 ? (
              <span
                style={{
                  position: "absolute",
                  top: 7,
                  right: 7,
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: "#D93636",
                }}
              />
            ) : null}
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="screen-scroll" style={{ padding: "14px 14px 24px", display: "flex", flexDirection: "column", gap: 16 }}>
        {/* 2x2 Summary KPI Grid */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <KpiTile
            count={highRiskPatients.length}
            label={strings.todaysFollowUps}
            icon={<CalendarClock size={17} />}
            bg="#E7F6EE"
            fg="#116746"
            onClick={onOpenFollowUps}
          />
          <KpiTile
            count={highRiskPatients.length}
            label={strings.highRiskPatients}
            icon={<ShieldAlert size={17} />}
            bg="#FFEDEA"
            fg="#D93636"
            onClick={onOpenFamilies}
          />
          <KpiTile
            count={store.visits.length}
            label={strings.visitsCompleted}
            icon={<Stethoscope size={17} />}
            bg="#E7F6EE"
            fg="#116746"
            onClick={onOpenVisits}
          />
          <KpiTile
            count={pendingCount}
            label={strings.pendingSync}
            icon={<RefreshCw size={17} />}
            bg="#FFF6DB"
            fg="#4D3400"
            onClick={onOpenSyncStatus}
          />
        </div>

        {/* Needs Attention Today */}
        <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>{strings.needsAttentionToday}</h3>
            <button
              type="button"
              onClick={onOpenFamilies}
              style={{ border: "none", background: "transparent", color: "#116746", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
            >
              See all
            </button>
          </div>

          {highRiskPatients.slice(0, 3).map((patient) => (
            <div
              key={patient.id}
              onClick={() => onOpenPatient(patient.id)}
              className={`sw-card clickable ${patient.riskLevel === "CRITICAL" ? "critical" : ""}`}
              style={{ display: "flex", flexDirection: "column", gap: 8 }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                <div>
                  <div style={{ fontSize: 14.5, fontWeight: 800 }}>
                    {patient.fullName} • {patient.ageYears}
                    {patient.gender}
                  </div>
                  <div style={{ fontSize: 12, color: "#434844" }}>
                    {patient.houseNumber}, {patient.villageName}
                  </div>
                </div>
                <RiskBadge riskLevel={patient.riskLevel} language={store.language} />
              </div>

              <div style={{ fontSize: 12.5, color: "#182C25" }}>
                {patient.latestReason ?? "Follow-up screening recommended"}
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <SyncPill status={patient.syncStatus} />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onStartVisit(patient.id);
                  }}
                  style={{
                    border: "none",
                    borderRadius: 11,
                    padding: "7px 12px",
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: "pointer",
                    background: patient.riskLevel === "CRITICAL" ? "#16865B" : "#E7F6EE",
                    color: patient.riskLevel === "CRITICAL" ? "#FFFFFF" : "#116746",
                  }}
                >
                  {strings.startVisit}
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* 2x3 Quick Actions */}
        <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>{strings.quickActions}</h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
            <QuickActionCard label={strings.addFamily} icon={<Home size={18} color="#116746" />} onClick={onOpenAddFamily} />
            <QuickActionCard
              label={strings.registerPatient}
              icon={<UserPlus size={18} color="#116746" />}
              onClick={() => {
                if (store.families[0]) onOpenAddMember(store.families[0].id);
                else onOpenAddFamily();
              }}
            />
            <QuickActionCard
              label={strings.startHealthVisit}
              icon={<Stethoscope size={18} color="#116746" />}
              onClick={() => onStartVisit()}
            />
            <QuickActionCard label={strings.searchPatient} icon={<Search size={18} color="#116746" />} onClick={onOpenFamilies} />
            <QuickActionCard label={strings.viewReferrals} icon={<ShieldAlert size={18} color="#116746" />} onClick={onOpenReferrals} />
            <QuickActionCard label={strings.syncRecords} icon={<RefreshCw size={18} color="#116746" />} onClick={onOpenSyncStatus} />
          </div>
        </div>

        {/* Doctor & Supervisor Updates */}
        {latestDoctor ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>{strings.doctorSupervisorUpdates}</h3>
            <div onClick={onOpenNotifications} className="sw-card clickable" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontSize: 13, fontWeight: 800, color: "#116746" }}>
                  {store.language === "hi" ? latestDoctor.titleHi : latestDoctor.title}
                </span>
                <ChevronRight size={16} color="#718078" />
              </div>
              <div style={{ fontSize: 12.5, color: "#434844" }}>
                {store.language === "hi" ? latestDoctor.messageHi : latestDoctor.message}
              </div>
              <div style={{ fontSize: 11, color: "#718078" }}>
                {latestDoctor.authorName} • {latestDoctor.authorRole}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};

const KpiTile: React.FC<{
  count: number;
  label: string;
  icon: React.ReactNode;
  bg: string;
  fg: string;
  onClick: () => void;
}> = ({ count, label, icon, bg, fg, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="sw-card clickable"
    style={{
      textAlign: "left",
      padding: 13,
      display: "flex",
      flexDirection: "column",
      gap: 6,
      border: "1px solid #E4EBE7",
    }}
  >
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
      <span className="tabular-num" style={{ fontSize: 22, fontWeight: 800, color: fg }}>
        {count}
      </span>
      <div
        style={{
          width: 32,
          height: 32,
          borderRadius: 10,
          background: bg,
          color: fg,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {icon}
      </div>
    </div>
    <span style={{ fontSize: 12, fontWeight: 700, color: "#182C25" }}>{label}</span>
  </button>
);

const QuickActionCard: React.FC<{
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
}> = ({ label, icon, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="sw-card clickable"
    style={{
      padding: "11px 8px",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: 7,
      textAlign: "center",
    }}
  >
    <div
      style={{
        width: 36,
        height: 36,
        borderRadius: 11,
        background: "#E7F6EE",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {icon}
    </div>
    <span style={{ fontSize: 11.5, fontWeight: 700, color: "#182C25", lineHeight: 1.25 }}>{label}</span>
  </button>
);

export const FamiliesSearchScreen: React.FC<{
  store: AppLocalStore;
  strings: AppStrings;
  onOpenPatient: (id: string) => void;
  onStartVisit: (patientId: string) => void;
  onOpenAddFamily: () => void;
  onOpenAddMember: (familyId: string) => void;
}> = ({ store, strings, onOpenPatient, onStartVisit, onOpenAddFamily, onOpenAddMember }) => {
  const [query, setQuery] = useState("");
  const [riskFilter, setRiskFilter] = useState<"ALL" | "CRITICAL" | "WARNING">("ALL");

  const filtered = store.patients.filter((p) => {
    const matchQ =
      !query.trim() ||
      p.fullName.toLowerCase().includes(query.toLowerCase()) ||
      p.houseNumber.toLowerCase().includes(query.toLowerCase());
    const matchR = riskFilter === "ALL" || p.riskLevel === riskFilter;
    return matchQ && matchR;
  });

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <ScreenTopBar
        title={strings.familiesPatientsTitle}
        trailing={
          <button
            type="button"
            onClick={onOpenAddFamily}
            style={{
              border: "none",
              borderRadius: 10,
              background: "#E7F6EE",
              color: "#116746",
              padding: "6px 10px",
              fontSize: 12,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            + Family
          </button>
        }
      />

      <div className="screen-scroll" style={{ padding: "12px 14px 24px", display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ position: "relative" }}>
          <Search size={16} color="#718078" style={{ position: "absolute", left: 12, top: 12 }} />
          <input
            className="sw-input"
            style={{ paddingLeft: 36 }}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search patient name or house..."
          />
        </div>

        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {(["ALL", "CRITICAL", "WARNING"] as const).map((tier) => (
            <button
              key={tier}
              type="button"
              onClick={() => setRiskFilter(tier)}
              className={`sw-chip ${riskFilter === tier ? "selected" : ""}`}
            >
              {tier === "ALL" ? `All (${store.patients.length})` : tier}
            </button>
          ))}
        </div>

        {filtered.map((p) => (
          <div key={p.id} onClick={() => onOpenPatient(p.id)} className={`sw-card clickable ${p.riskLevel === "CRITICAL" ? "critical" : ""}`} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <div>
                <div style={{ fontSize: 14.5, fontWeight: 800 }}>
                  {p.fullName} • {p.ageYears}
                  {p.gender}
                </div>
                <div style={{ fontSize: 12, color: "#434844" }}>
                  {p.houseNumber} • {p.villageName}
                </div>
              </div>
              <RiskBadge riskLevel={p.riskLevel} language={store.language} />
            </div>
            <div style={{ fontSize: 12, color: "#434844" }}>{p.latestReason}</div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <SyncPill status={p.syncStatus} />
              <div style={{ display: "flex", gap: 6 }}>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenAddMember(p.familyId);
                  }}
                  style={{ borderRadius: 10, border: "1px solid #E4EBE7", background: "#FFFFFF", padding: "6px 9px", fontSize: 11.5, fontWeight: 700, cursor: "pointer" }}
                >
                  + Member
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onStartVisit(p.id);
                  }}
                  style={{ borderRadius: 10, border: "none", background: "#16865B", color: "#FFFFFF", padding: "6px 10px", fontSize: 11.5, fontWeight: 700, cursor: "pointer" }}
                >
                  {strings.startVisit}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const HouseholdRegistrationScreen: React.FC<{
  store: AppLocalStore;
  strings: AppStrings;
  onBack: () => void;
  onRegister: (input: { headName: string; houseNumber: string; locality: string; phone?: string }) => Household;
  onOpenAddMember: (familyId: string) => void;
}> = ({ store, strings, onBack, onRegister, onOpenAddMember }) => {
  const [headName, setHeadName] = useState("");
  const [houseNumber, setHouseNumber] = useState("");
  const [locality, setLocality] = useState("East Tola");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!headName.trim() || !houseNumber.trim()) {
      setError("Enter household head name and house number.");
      return;
    }
    const created = onRegister({ headName, houseNumber, locality, phone: phone || undefined });
    onOpenAddMember(created.id);
  };

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <ScreenTopBar title={strings.registerHouseholdTitle} onBack={onBack} />
      <form onSubmit={handleSave} className="screen-scroll" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="sw-card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700 }}>Head of Household Name (Synthetic)</label>
            <input className="sw-input" value={headName} onChange={(e) => setHeadName(e.target.value)} placeholder="e.g. Mohan Verma" />
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700 }}>House Number</label>
            <input className="sw-input" value={houseNumber} onChange={(e) => setHouseNumber(e.target.value)} placeholder="e.g. 28" />
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700 }}>Tola / Ward</label>
            <input className="sw-input" value={locality} onChange={(e) => setLocality(e.target.value)} />
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700 }}>Village</label>
            <input className="sw-input" value={store.user.villageName} disabled />
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700 }}>Phone (Optional)</label>
            <input className="sw-input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98765xxxxx" />
          </div>
          {error ? <div style={{ color: "#D93636", fontSize: 12, fontWeight: 700 }}>{error}</div> : null}
          <button type="submit" className="sw-btn-primary">
            {strings.saveHouseholdLocally}
          </button>
        </div>
      </form>
    </div>
  );
};

export const AddMemberScreen: React.FC<{
  household: Household | undefined;
  strings: AppStrings;
  onBack: () => void;
  onSaveMember: (input: {
    familyId: string;
    fullName: string;
    ageYears: number;
    gender: "F" | "M" | "O";
    isPregnant: boolean;
    gestationWeeks?: number;
  }) => Patient;
}> = ({ household, strings, onBack, onSaveMember }) => {
  const [fullName, setFullName] = useState("");
  const [ageYears, setAgeYears] = useState("26");
  const [gender, setGender] = useState<"F" | "M">("F");
  const [isPregnant, setIsPregnant] = useState(true);
  const [gestWeeks, setGestWeeks] = useState("24");
  const [err, setErr] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!household) return;
    if (!fullName.trim()) {
      setErr("Enter member full name.");
      return;
    }
    onSaveMember({
      familyId: household.id,
      fullName: fullName.trim(),
      ageYears: Math.max(0, Number.parseInt(ageYears || "26", 10) || 26),
      gender,
      isPregnant,
      gestationWeeks: isPregnant ? Number.parseInt(gestWeeks || "24", 10) || 24 : undefined,
    });
  };

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <ScreenTopBar title={strings.addMemberTitle} onBack={onBack} />
      <form onSubmit={submit} className="screen-scroll" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="sw-card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: "#116746" }}>
            {household?.houseNumber ?? "Selected Family"} • {household?.headName}
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700 }}>Full Name (Synthetic)</label>
            <input className="sw-input" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="e.g. Rekha Devi" />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700 }}>Age (Years)</label>
              <input className="sw-input" type="number" value={ageYears} onChange={(e) => setAgeYears(e.target.value)} />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700 }}>Gender</label>
              <select className="sw-input" value={gender} onChange={(e) => setGender(e.target.value as "F" | "M")}>
                <option value="F">Female</option>
                <option value="M">Male</option>
              </select>
            </div>
          </div>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 600 }}>
            <input type="checkbox" checked={isPregnant} onChange={(e) => setIsPregnant(e.target.checked)} />
            Pregnant / Maternal Screening
          </label>
          {isPregnant ? (
            <div>
              <label style={{ fontSize: 12, fontWeight: 700 }}>Gestation Weeks</label>
              <input className="sw-input" type="number" value={gestWeeks} onChange={(e) => setGestWeeks(e.target.value)} />
            </div>
          ) : null}
          {err ? <div style={{ color: "#D93636", fontSize: 12, fontWeight: 700 }}>{err}</div> : null}
          <button type="submit" className="sw-btn-primary">
            {strings.saveMember}
          </button>
        </div>
      </form>
    </div>
  );
};

export const PatientProfileScreen: React.FC<{
  patient: Patient | undefined;
  visits: HealthVisit[];
  store: AppLocalStore;
  strings: AppStrings;
  onBack: () => void;
  onStartVisit: (patientId: string) => void;
  onOpenReferral: (patientId: string) => void;
}> = ({ patient, visits, store, strings, onBack, onStartVisit, onOpenReferral }) => {
  if (!patient) {
    return (
      <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
        <ScreenTopBar title={strings.patientProfileTitle} onBack={onBack} />
        <div style={{ padding: 24, textAlign: "center", color: "#434844" }}>Patient record not found.</div>
      </div>
    );
  }

  const bpTrend = visits.filter((v) => v.bpSystolic).map((v) => v.bpSystolic!);

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <ScreenTopBar
        title={strings.patientProfileTitle}
        onBack={onBack}
        trailing={<RiskBadge riskLevel={patient.riskLevel} language={store.language} />}
      />

      <div className="screen-scroll" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="sw-card" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 44, height: 44, borderRadius: "50%", background: "#E7F6EE", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Users size={22} color="#116746" />
            </div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 800 }}>
                {patient.fullName} • {patient.ageYears}
                {patient.gender}
              </div>
              <div style={{ fontSize: 12, color: "#434844" }}>
                {patient.houseNumber}, {patient.villageName}
                {patient.isPregnant ? ` • ANC ${patient.gestationWeeks ?? 24}w` : ""}
              </div>
            </div>
          </div>
          <div style={{ fontSize: 12.5, color: "#182C25" }}>{patient.latestReason}</div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <SyncPill status={patient.syncStatus} />
            <span style={{ fontSize: 11.5, fontWeight: 700, color: "#116746" }}>
              Referral: {patient.referralStatus}
            </span>
          </div>
        </div>

        <button type="button" className="sw-btn-primary" onClick={() => onStartVisit(patient.id)}>
          <Activity size={17} /> Start New Health Visit
        </button>

        {patient.riskLevel === "CRITICAL" ? (
          <button type="button" className="sw-btn-secondary" onClick={() => onOpenReferral(patient.id)}>
            <ShieldAlert size={17} /> {strings.proceedCriticalReferral}
          </button>
        ) : null}

        {bpTrend.length > 0 ? (
          <div className="sw-card">
            <div style={{ fontSize: 13.5, fontWeight: 800, marginBottom: 8 }}>{strings.vitalTrendsTitle} (Systolic BP)</div>
            <div style={{ display: "flex", alignItems: "flex-end", gap: 8, height: 52 }}>
              {bpTrend.slice(0, 6).reverse().map((val, idx) => (
                <div key={idx} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 3 }}>
                  <div
                    style={{
                      width: "100%",
                      height: Math.max(12, Math.min(44, ((val - 80) / 120) * 44)),
                      borderRadius: 6,
                      background: val >= 160 ? "#D93636" : val >= 140 ? "#F2A900" : "#16865B",
                    }}
                  />
                  <span style={{ fontSize: 10, fontWeight: 700 }}>{val}</span>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <div style={{ fontSize: 14, fontWeight: 800 }}>{strings.recentVisitsTitle} ({visits.length})</div>
        {visits.map((v) => (
          <div key={v.id} className="sw-card" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 13, fontWeight: 800 }}>{v.visitType}</span>
              <RiskBadge riskLevel={v.riskLevel} language={store.language} />
            </div>
            <div style={{ fontSize: 12, color: "#434844" }}>
              {[
                v.bpSystolic ? `BP ${v.bpSystolic}/${v.bpDiastolic}` : null,
                v.temperatureF ? `Temp ${v.temperatureF}°F` : null,
                v.spo2 ? `SpO2 ${v.spo2}%` : null,
                v.bloodSugarRbs ? `Sugar ${v.bloodSugarRbs}` : null,
              ]
                .filter(Boolean)
                .join(" • ")}
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 11, color: "#718078" }}>{v.recordedAt.slice(0, 10)}</span>
              <SyncPill status={v.syncStatus} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
