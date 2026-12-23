import React, { useMemo, useState } from "react";
import { CheckCircle2, PhoneCall, ShieldAlert } from "lucide-react";
import {
  evaluateDeterministicRisk,
  type AppLocalStore,
  type HealthVisit,
  type Patient,
} from "../data/seedAndStore";
import type { AppStrings } from "../data/strings";
import { MedicalDisclaimerCard, RiskBadge, ScreenTopBar, SyncPill } from "./SharedComponents";

const DANGER_CHIPS = [
  { id: "chest_pain", label: "Chest Pain", danger: true },
  { id: "vaginal_bleeding", label: "Bleeding", danger: true },
  { id: "reduced_fetal_movement", label: "Reduced Fetal Mvmt", danger: true },
  { id: "convulsions", label: "Convulsions", danger: true },
  { id: "chest_indrawing", label: "Chest Indrawing", danger: true },
  { id: "headache", label: "Headache", danger: false },
  { id: "swelling", label: "Pedal Swelling", danger: false },
  { id: "fever", label: "Fever", danger: false },
];

export const DynamicHealthVisitWizard: React.FC<{
  preselectedPatientId?: string;
  store: AppLocalStore;
  strings: AppStrings;
  onBack: () => void;
  onSaveVisit: (input: {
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
  }) => HealthVisit;
  onVisitSaved: (visitId: string, patientId: string) => void;
}> = ({ preselectedPatientId, store, strings, onBack, onSaveVisit, onVisitSaved }) => {
  const [step, setStep] = useState(1);
  const [selectedId, setSelectedId] = useState(
    preselectedPatientId ?? store.patients[0]?.id ?? ""
  );
  const activePatient = store.patients.find((p) => p.id === selectedId) ?? store.patients[0];

  const [bpSys, setBpSys] = useState("172");
  const [bpDia, setBpDia] = useState("112");
  const [tempF, setTempF] = useState("98.8");
  const [spo2, setSpo2] = useState("97");
  const [respRate, setRespRate] = useState("22");
  const [sugar, setSugar] = useState("");
  const [activity, setActivity] = useState("RESTING");
  const [heat, setHeat] = useState("NONE");
  const [rested, setRested] = useState(true);
  const [symptoms, setSymptoms] = useState<string[]>(["headache", "swelling"]);
  const [notes, setNotes] = useState("");

  const liveEval = useMemo(
    () =>
      evaluateDeterministicRisk({
        bpSystolic: bpSys ? Number(bpSys) : undefined,
        bpDiastolic: bpDia ? Number(bpDia) : undefined,
        temperatureF: tempF ? Number(tempF) : undefined,
        spo2: spo2 ? Number(spo2) : undefined,
        respiratoryRate: respRate ? Number(respRate) : undefined,
        bloodSugarRbs: sugar ? Number(sugar) : undefined,
        symptoms,
        ageYears: activePatient?.ageYears ?? 28,
        isPregnant: activePatient?.isPregnant ?? false,
      }),
    [activePatient, bpDia, bpSys, respRate, spo2, sugar, symptoms, tempF]
  );

  const stepTitles = [
    "Step 1: Patient Details",
    "Step 2: Common Vitals",
    "Step 3: Activity & Heat Context",
    "Step 4: Symptoms & Notes",
    "Step 5: Review & Save",
  ];

  const applyQuickPreset = (kind: "CRITICAL" | "NORMAL") => {
    if (kind === "CRITICAL") {
      setBpSys("180");
      setBpDia("115");
      setTempF("101.8");
      setSpo2("88");
      setRespRate("32");
      setSymptoms(["headache", "chest_pain"]);
    } else {
      setBpSys("118");
      setBpDia("76");
      setTempF("98.4");
      setSpo2("98");
      setRespRate("16");
      setSymptoms([]);
    }
  };

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <ScreenTopBar
        title={strings.healthVisitTitle}
        onBack={onBack}
        trailing={<RiskBadge riskLevel={liveEval.riskLevel} language={store.language} />}
      />

      {/* Stepper Header & Live Risk Bar */}
      <div style={{ background: "#FFFFFF", borderBottom: "1px solid #E4EBE7", padding: "9px 14px", display: "flex", flexDirection: "column", gap: 7 }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
          <span style={{ fontWeight: 800, color: "#116746" }}>{stepTitles[step - 1]}</span>
          <span style={{ fontWeight: 700, color: "#434844" }}>{step} / 5 • Rules v1.0.0</span>
        </div>
        <div style={{ height: 6, borderRadius: 999, background: "#EDF2EC", overflow: "hidden" }}>
          <div
            style={{
              width: `${(step / 5) * 100}%`,
              height: "100%",
              background:
                liveEval.riskLevel === "CRITICAL"
                  ? "#D93636"
                  : liveEval.riskLevel === "WARNING"
                    ? "#F2A900"
                    : "#16865B",
              transition: "width 0.2s ease",
            }}
          />
        </div>
        {liveEval.reasons.length > 0 ? (
          <div
            style={{
              borderRadius: 10,
              background: liveEval.riskLevel === "CRITICAL" ? "#FFEDEA" : "#FFF6DB",
              color: liveEval.riskLevel === "CRITICAL" ? "#690005" : "#4D3400",
              padding: "7px 10px",
              fontSize: 11.5,
              fontWeight: 700,
            }}
          >
            Live Flag ({liveEval.screeningRiskLevel}): {liveEval.reasons[0]}
          </div>
        ) : null}
      </div>

      {/* Step Content */}
      <div className="screen-scroll" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 12 }}>
        {step === 1 ? (
          <div className="sw-card" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ fontSize: 15, fontWeight: 800 }}>Select Village Member</div>
            {store.patients.map((p) => {
              const selected = p.id === activePatient?.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedId(p.id)}
                  style={{
                    textAlign: "left",
                    borderRadius: 14,
                    padding: 11,
                    border: `${selected ? 2 : 1}px solid ${selected ? "#16865B" : "#E4EBE7"}`,
                    background: selected ? "#E7F6EE" : "#F6F8F7",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    cursor: "pointer",
                  }}
                >
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 800, color: "#182C25" }}>
                      {p.fullName} • {p.ageYears}
                      {p.gender}
                    </div>
                    <div style={{ fontSize: 11.5, color: "#434844" }}>
                      {p.houseNumber} {p.isPregnant ? "• Pregnant ANC" : ""}
                    </div>
                  </div>
                  <RiskBadge riskLevel={p.riskLevel} language={store.language} />
                </button>
              );
            })}
          </div>
        ) : null}

        {step === 2 ? (
          <div className="sw-card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 15, fontWeight: 800 }}>Common Vitals</span>
              <div style={{ display: "flex", gap: 6 }}>
                <button type="button" className="sw-chip danger-selected" onClick={() => applyQuickPreset("CRITICAL")}>
                  Critical Fill
                </button>
                <button type="button" className="sw-chip selected" onClick={() => applyQuickPreset("NORMAL")}>
                  Normal
                </button>
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 9 }}>
              <div>
                <label style={{ fontSize: 11.5, fontWeight: 700 }}>BP Systolic (mmHg)</label>
                <input className="sw-input" type="number" value={bpSys} onChange={(e) => setBpSys(e.target.value)} />
              </div>
              <div>
                <label style={{ fontSize: 11.5, fontWeight: 700 }}>BP Diastolic (mmHg)</label>
                <input className="sw-input" type="number" value={bpDia} onChange={(e) => setBpDia(e.target.value)} />
              </div>
              <div>
                <label style={{ fontSize: 11.5, fontWeight: 700 }}>Temperature (°F)</label>
                <input className="sw-input" type="number" step="0.1" value={tempF} onChange={(e) => setTempF(e.target.value)} />
              </div>
              <div>
                <label style={{ fontSize: 11.5, fontWeight: 700 }}>SpO2 (%)</label>
                <input className="sw-input" type="number" value={spo2} onChange={(e) => setSpo2(e.target.value)} />
              </div>
              <div>
                <label style={{ fontSize: 11.5, fontWeight: 700 }}>Resp Rate (/min)</label>
                <input className="sw-input" type="number" value={respRate} onChange={(e) => setRespRate(e.target.value)} />
              </div>
              <div>
                <label style={{ fontSize: 11.5, fontWeight: 700 }}>Blood Sugar (mg/dL)</label>
                <input className="sw-input" type="number" value={sugar} onChange={(e) => setSugar(e.target.value)} placeholder="Optional" />
              </div>
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="sw-card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ fontSize: 15, fontWeight: 800 }}>Physical Activity & Heat Exposure</div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700 }}>Recent Activity</label>
              <select className="sw-input" value={activity} onChange={(e) => setActivity(e.target.value)}>
                <option value="RESTING">Resting / Seated</option>
                <option value="WALKING">Walking</option>
                <option value="FARM_WORK">Outdoor Farm Work</option>
                <option value="HEAVY_LIFTING">Heavy Lifting</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700 }}>Heat Exposure</label>
              <select className="sw-input" value={heat} onChange={(e) => setHeat(e.target.value)}>
                <option value="NONE">None / Indoors</option>
                <option value="PROLONGED">Prolonged Sun</option>
                <option value="EXTREME">Extreme Heat</option>
              </select>
            </div>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 600 }}>
              <input type="checkbox" checked={rested} onChange={(e) => setRested(e.target.checked)} />
              Patient rested quietly 5 minutes before BP
            </label>
          </div>
        ) : null}

        {step === 4 ? (
          <div className="sw-card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ fontSize: 15, fontWeight: 800 }}>Symptoms & Danger Signs</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
              {DANGER_CHIPS.map((c) => {
                const selected = symptoms.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() =>
                      setSymptoms((prev) =>
                        prev.includes(c.id) ? prev.filter((x) => x !== c.id) : [...prev, c.id]
                      )
                    }
                    className={`sw-chip ${selected ? (c.danger ? "danger-selected" : "selected") : ""}`}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700 }}>Field Observation Note</label>
              <textarea
                className="sw-input"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional observation notes..."
              />
            </div>
          </div>
        ) : null}

        {step === 5 ? (
          <>
            <div className={`sw-card ${liveEval.riskLevel === "CRITICAL" ? "critical" : ""}`} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ fontSize: 16, fontWeight: 800 }}>Review Offline Screening</div>
              <div style={{ fontSize: 13.5, fontWeight: 700 }}>
                Patient: {activePatient?.fullName} • {activePatient?.houseNumber}
              </div>
              <div style={{ fontSize: 12.5 }}>
                Predicted Triage: <strong>{liveEval.screeningRiskLevel} ({liveEval.riskLevel})</strong> • Score {liveEval.score}
              </div>
              {liveEval.reasons.length > 0 ? (
                <ul style={{ margin: "4px 0", paddingLeft: 18, fontSize: 12, color: "#434844" }}>
                  {liveEval.reasons.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              ) : (
                <div style={{ fontSize: 12.5, color: "#116746" }}>No warning or critical threshold triggered.</div>
              )}
              <div style={{ borderRadius: 12, background: "#E7F6EE", color: "#116746", padding: 10, fontSize: 12, fontWeight: 600 }}>
                {store.isOnline
                  ? "Device is Online: Record saves locally with UUID and syncs live to Doctor Portal."
                  : "Device is Offline: Record queues safely locally until internet returns."}
              </div>
            </div>
            <MedicalDisclaimerCard text={strings.screeningDisclaimer} />
          </>
        ) : null}
      </div>

      {/* Footer Wizard Buttons */}
      <div style={{ background: "#FFFFFF", borderTop: "1px solid #E4EBE7", padding: "12px 14px", display: "flex", gap: 8 }}>
        {step > 1 ? (
          <button type="button" className="sw-btn-secondary" style={{ flex: 1 }} onClick={() => setStep((s) => s - 1)}>
            Previous
          </button>
        ) : null}
        {step < 5 ? (
          <button type="button" className="sw-btn-primary" style={{ flex: 1.4 }} onClick={() => setStep((s) => s + 1)}>
            Next Step
          </button>
        ) : (
          <button
            type="button"
            className="sw-btn-primary"
            style={{ flex: 1.6 }}
            disabled={!activePatient}
            onClick={() => {
              if (!activePatient) return;
              const saved = onSaveVisit({
                patient: activePatient,
                visitType: activePatient.isPregnant ? "ANC Screening Visit" : "Home Health Visit",
                bpSystolic: bpSys ? Number(bpSys) : undefined,
                bpDiastolic: bpDia ? Number(bpDia) : undefined,
                temperatureF: tempF ? Number(tempF) : undefined,
                spo2: spo2 ? Number(spo2) : undefined,
                respiratoryRate: respRate ? Number(respRate) : undefined,
                bloodSugarRbs: sugar ? Number(sugar) : undefined,
                symptoms,
                notes: notes || undefined,
                activityContext: {
                  recent_activity: activity,
                  recent_heat_exposure: heat,
                  resting_before_measurement: rested,
                },
              });
              onVisitSaved(saved.id, activePatient.id);
            }}
          >
            {strings.saveHealthVisit}
          </button>
        )}
      </div>
    </div>
  );
};

export const RiskResultScreen: React.FC<{
  visit: HealthVisit | undefined;
  patient: Patient | undefined;
  store: AppLocalStore;
  strings: AppStrings;
  onBackHome: () => void;
  onProceedToReferral: (patientId: string) => void;
}> = ({ visit, patient, store, strings, onBackHome, onProceedToReferral }) => {
  const level = visit?.riskLevel ?? "NORMAL";
  const banner =
    level === "CRITICAL"
      ? { bg: "#FFEDEA", border: "#D93636", fg: "#690005", title: strings.criticalRiskTitle }
      : level === "WARNING"
        ? { bg: "#FFF6DB", border: "#F2A900", fg: "#4D3400", title: strings.warningRiskTitle }
        : { bg: "#E7F6EE", border: "#16865B", fg: "#003823", title: strings.normalRiskTitle };

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <ScreenTopBar
        title={strings.riskAssessmentTitle}
        trailing={<span style={{ fontSize: 11, fontWeight: 700, color: "#116746", background: "#E7F6EE", padding: "4px 9px", borderRadius: 999 }}>{strings.onDeviceRulesChip}</span>}
      />

      <div className="screen-scroll" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 12 }}>
        <div
          style={{
            borderRadius: 20,
            background: banner.bg,
            border: `2px solid ${banner.border}`,
            padding: 16,
            color: banner.fg,
            display: "flex",
            flexDirection: "column",
            gap: 8,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 15, fontWeight: 800 }}>
              {level === "CRITICAL" ? <ShieldAlert size={20} /> : <CheckCircle2 size={20} />}
              <span>{banner.title}</span>
            </div>
          </div>
          <div style={{ fontSize: 13.5, fontWeight: 700 }}>
            {patient?.fullName} • {visit?.screeningRiskLevel ?? "GREEN"}
          </div>
          {visit && visit.riskReasons.length > 0 ? (
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5 }}>
              {visit.riskReasons.map((r, idx) => (
                <li key={idx}>{r}</li>
              ))}
            </ul>
          ) : (
            <div style={{ fontSize: 12.5 }}>All measured vitals within routine threshold.</div>
          )}
        </div>

        <div className="sw-card" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: 12.5, fontWeight: 700 }}>
            {store.isOnline ? "Synced Live to PHC Server" : "Queued Offline Locally"}
          </span>
          <SyncPill status={visit?.syncStatus ?? "PENDING_SYNC"} />
        </div>

        <MedicalDisclaimerCard text={strings.screeningDisclaimer} />

        {patient && level === "CRITICAL" ? (
          <button type="button" className="sw-btn-primary" onClick={() => onProceedToReferral(patient.id)}>
            <ShieldAlert size={17} /> {strings.proceedCriticalReferral}
          </button>
        ) : null}

        <button type="button" className="sw-btn-secondary" onClick={onBackHome}>
          Done • Return Home
        </button>
      </div>
    </div>
  );
};

export const CriticalReferralScreen: React.FC<{
  patient: Patient | undefined;
  latestVisit: HealthVisit | undefined;
  store: AppLocalStore;
  strings: AppStrings;
  onBack: () => void;
  onMarkReferred: (patientId: string) => void;
}> = ({ patient, latestVisit, store, strings, onBack, onMarkReferred }) => {
  const [calledPhc, setCalledPhc] = useState(false);

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <ScreenTopBar title={strings.urgentReferralTitle} onBack={onBack} />
      <div className="screen-scroll" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 12 }}>
        <div
          style={{
            borderRadius: 20,
            background: "#FFEDEA",
            border: "2px solid #D93636",
            padding: 16,
            color: "#690005",
            display: "flex",
            flexDirection: "column",
            gap: 8,
          }}
        >
          <div style={{ fontSize: 16, fontWeight: 800 }}>Urgent PHC Referral Required</div>
          <div style={{ fontSize: 14, fontWeight: 700 }}>
            {patient?.fullName ?? "Patient"} • {patient?.houseNumber}
          </div>
          <div style={{ fontSize: 12.5 }}>
            {latestVisit?.riskReasons.join(" • ") || patient?.latestReason}
          </div>
        </div>

        <div className="sw-card" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ fontSize: 14, fontWeight: 800 }}>{store.user.phcName}</div>
          <div style={{ fontSize: 12.5, color: "#434844" }}>
            Medical Officer Desk • {store.user.phcPhone}
          </div>
          <button
            type="button"
            className="sw-btn-secondary"
            onClick={() => setCalledPhc(true)}
            style={{ marginTop: 4 }}
          >
            <PhoneCall size={16} /> {calledPhc ? "Call Logged (PHC Devpur Demo)" : strings.callPhc}
          </button>
        </div>

        {patient ? (
          <button
            type="button"
            className="sw-btn-primary"
            onClick={() => {
              onMarkReferred(patient.id);
              onBack();
            }}
          >
            <CheckCircle2 size={17} /> {strings.markReferred} ({patient.referralStatus})
          </button>
        ) : null}
      </div>
    </div>
  );
};
