"use client";

import * as React from "react";
import {
  CheckCircle2,
  Clock,
  MessageSquarePlus,
  Send,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, useToast } from "@/components/ui";
import type { ClinicalCaseRecord, DoctorAdviceRecord } from "@/types/domain";

export interface DoctorAdviceViewProps {
  initialAdvice: DoctorAdviceRecord[];
  patients: ClinicalCaseRecord[];
}

export function DoctorAdviceView({ initialAdvice, patients }: DoctorAdviceViewProps) {
  const { toast } = useToast();
  const [adviceList, setAdviceList] = React.useState<DoctorAdviceRecord[]>(initialAdvice);
  const [selectedPatientId, setSelectedPatientId] = React.useState<string>(
    patients[0]?.id ?? ""
  );
  const [category, setCategory] = React.useState<string>("PHC Referral Preparation");
  const [priority, setPriority] = React.useState<"Urgent" | "Important" | "Normal">("Urgent");
  const [message, setMessage] = React.useState<string>("");

  const selectedPatient = patients.find((p) => p.id === selectedPatientId) ?? patients[0];

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!message.trim() || !selectedPatient) {
      toast({
        title: "Enter clinical advice message",
        description: "Provide concise field guidance for the assigned ASHA worker.",
        variant: "warning",
      });
      return;
    }

    const newItem: DoctorAdviceRecord = {
      id: `adv-${Date.now()}`,
      patientName: selectedPatient.patientName,
      villageName: selectedPatient.villageName,
      ashaName: selectedPatient.ashaName,
      category,
      priority,
      message: message.trim(),
      deliveryStatus: "PENDING_SYNC",
      expiresLabel: "Next ASHA sync",
    };

    setAdviceList((prev) => [newItem, ...prev]);
    setMessage("");
    toast({
      title: `Advice queued for ${selectedPatient.ashaName}`,
      description: `Will deliver on next offline-first sync for ${selectedPatient.patientName}.`,
      variant: "success",
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-ink">
          Doctor Advice to Field ASHA Workers
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Send concise, actionable follow-up instructions delivered cleanly to ASHA mobile apps on
          their next offline sync cycle.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Compose ASHA Instruction</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="advice-patient"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-muted"
                >
                  Select Screened Patient
                </label>
                <select
                  id="advice-patient"
                  value={selectedPatientId}
                  onChange={(e) => setSelectedPatientId(e.target.value)}
                  className="h-10 w-full rounded-xl border border-border-subtle bg-canvas px-3 text-sm text-ink outline-none focus:border-teal"
                >
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.patientName} — {p.villageName} ({p.ashaName})
                    </option>
                  ))}
                </select>
              </div>

              {selectedPatient ? (
                <div className="rounded-xl border border-border-subtle bg-canvas p-3 text-xs text-ink-muted">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-ink">Target ASHA:</span>
                    <span className="inline-flex items-center gap-1 font-medium text-navy">
                      <UserCheck className="h-3.5 w-3.5" />
                      {selectedPatient.ashaName}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between">
                    <span>Latest vitals:</span>
                    <span className="font-mono text-ink">
                      BP {selectedPatient.bp} • SpO2 {selectedPatient.spo2} •{" "}
                      {selectedPatient.tempF}
                    </span>
                  </div>
                </div>
              ) : null}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="advice-category"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-muted"
                  >
                    Action Category
                  </label>
                  <select
                    id="advice-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="h-10 w-full rounded-xl border border-border-subtle bg-canvas px-3 text-xs text-ink outline-none focus:border-teal"
                  >
                    <option>PHC Referral Preparation</option>
                    <option>Maternal Follow-Up</option>
                    <option>Vital Re-Check (24h)</option>
                    <option>Hydration &amp; Home Monitoring</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="advice-priority"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-muted"
                  >
                    Priority
                  </label>
                  <select
                    id="advice-priority"
                    value={priority}
                    onChange={(e) =>
                      setPriority(e.target.value as "Urgent" | "Important" | "Normal")
                    }
                    className="h-10 w-full rounded-xl border border-border-subtle bg-canvas px-3 text-xs text-ink outline-none focus:border-teal"
                  >
                    <option value="Urgent">Urgent</option>
                    <option value="Important">Important</option>
                    <option value="Normal">Normal</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="advice-text"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-muted"
                >
                  Field Instruction (Short &amp; Actionable)
                </label>
                <textarea
                  id="advice-text"
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="e.g., Re-check BP in 4 hours and arrange PHC transport today with ANC card."
                  className="w-full rounded-xl border border-border-subtle bg-canvas p-3 text-sm text-ink outline-none focus:border-teal"
                />
              </div>

              <div className="flex items-start gap-2 rounded-xl bg-teal-subtle p-3 text-xs text-navy">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Instructions focus on triage follow-up and PHC transport coordination. Avoid
                  sending prescription dosages over unverified offline queues.
                </span>
              </div>

              <Button type="submit" variant="primary" className="w-full">
                <Send className="h-4 w-4" />
                Queue Doctor Advice
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Dispatched Advice Log ({adviceList.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {adviceList.map((adv) => (
                <div
                  key={adv.id}
                  className="rounded-xl border border-border-subtle bg-canvas p-4 transition hover:border-teal"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <MessageSquarePlus className="h-4 w-4 text-teal" />
                      <span className="font-semibold text-ink">{adv.patientName}</span>
                      <span className="text-xs text-ink-muted">({adv.villageName})</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          adv.priority === "Urgent"
                            ? "critical"
                            : adv.priority === "Important"
                              ? "warning"
                              : "info"
                        }
                      >
                        {adv.priority}
                      </Badge>
                      <Badge variant={adv.deliveryStatus === "DELIVERED" ? "success" : "warning"}>
                        {adv.deliveryStatus === "DELIVERED" ? (
                          <span className="inline-flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3" />
                            Delivered
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            Pending Sync
                          </span>
                        )}
                      </Badge>
                    </div>
                  </div>

                  <p className="mt-2.5 text-sm text-ink">{adv.message}</p>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-2.5 text-xs text-ink-muted">
                    <span>
                      Assigned ASHA: <strong className="text-ink">{adv.ashaName}</strong> •{" "}
                      {adv.category}
                    </span>
                    <span>{adv.expiresLabel}</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
