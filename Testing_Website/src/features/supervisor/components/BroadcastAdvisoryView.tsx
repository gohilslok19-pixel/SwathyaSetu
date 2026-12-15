"use client";

import * as React from "react";
import { Radio, Send } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, useToast } from "@/components/ui";
import type { BroadcastAdvisoryItem } from "@/types/domain";

export interface BroadcastAdvisoryViewProps {
  initialAdvisories: BroadcastAdvisoryItem[];
}

export function BroadcastAdvisoryView({ initialAdvisories }: BroadcastAdvisoryViewProps) {
  const { toast } = useToast();
  const [advisories, setAdvisories] = React.useState(initialAdvisories);
  const [title, setTitle] = React.useState("");
  const [targetScope, setTargetScope] = React.useState("All Block ASHAs (Rampur PHC)");
  const [priority, setPriority] = React.useState<"Urgent" | "Important" | "Normal">("Important");
  const [message, setMessage] = React.useState("");

  const handleBroadcast = (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim() || !message.trim()) {
      toast({
        title: "Advisory title and message required",
        description: "Provide clear operational instructions before broadcasting.",
        variant: "warning",
      });
      return;
    }

    const created: BroadcastAdvisoryItem = {
      id: `brd-${Date.now()}`,
      title: title.trim(),
      targetScope,
      priority,
      message: message.trim(),
      sentDate: "Just now",
      deliveryLabel: "Queued for mobile sync pickup",
      tone: priority === "Urgent" ? "warning" : "normal",
    };
    setAdvisories((prev) => [created, ...prev]);
    setTitle("");
    setMessage("");
    toast({
      title: `Broadcast queued for ${targetScope}`,
      description: "ASHA apps will display this advisory banner after their next sync.",
      variant: "success",
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-ink">
          Block Advisory Broadcasts
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Dispatch sanitation alerts, camp notices, and ASHA offline-sync reminders across PHCs and
          villages.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Compose Block Advisory</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleBroadcast} className="space-y-4">
              <div>
                <label
                  htmlFor="adv-title"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-muted"
                >
                  Advisory Headline
                </label>
                <input
                  id="adv-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Chlorination & Waterborne Fever Drive — Rampur"
                  className="h-10 w-full rounded-xl border border-border-subtle bg-canvas px-3 text-sm text-ink outline-none focus:border-teal"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="adv-scope"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-muted"
                  >
                    Audience Scope
                  </label>
                  <select
                    id="adv-scope"
                    value={targetScope}
                    onChange={(e) => setTargetScope(e.target.value)}
                    className="h-10 w-full rounded-xl border border-border-subtle bg-canvas px-3 text-xs text-ink outline-none focus:border-teal"
                  >
                    <option>All Block ASHAs (Rampur PHC)</option>
                    <option>Rampur &amp; Sonpur Teams</option>
                    <option>PHC Medical Officers</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="adv-prio"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-muted"
                  >
                    Priority
                  </label>
                  <select
                    id="adv-prio"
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
                  htmlFor="adv-msg"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-muted"
                >
                  Operational Notice Body
                </label>
                <textarea
                  id="adv-msg"
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Clear operational guidance for village health teams..."
                  className="w-full rounded-xl border border-border-subtle bg-canvas p-3 text-sm text-ink outline-none focus:border-teal"
                />
              </div>

              <Button type="submit" variant="primary" className="w-full">
                <Send className="h-4 w-4" />
                Send Block Broadcast
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Recent Block Advisories ({advisories.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {advisories.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-border-subtle bg-canvas p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Radio className="h-4 w-4 text-teal" />
                      <h3 className="font-semibold text-ink">{item.title}</h3>
                    </div>
                    <Badge
                      variant={
                        item.priority === "Urgent"
                          ? "critical"
                          : item.priority === "Important"
                            ? "warning"
                            : "info"
                      }
                    >
                      {item.priority}
                    </Badge>
                  </div>

                  <p className="mt-2 text-sm text-ink-muted">{item.message}</p>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-2.5 text-xs text-ink-muted">
                    <span>
                      Target: <strong className="text-ink">{item.targetScope}</strong>
                    </span>
                    <span>
                      {item.sentDate} • <strong className="text-teal">{item.deliveryLabel}</strong>
                    </span>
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
