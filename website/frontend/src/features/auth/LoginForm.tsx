"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { HeartPulse, Lock, ShieldCheck, Smartphone, Stethoscope, Users } from "lucide-react";
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  useToast,
} from "@/components/ui";
import { publicConfig } from "@/lib/env";

interface DemoAccountHint {
  label: string;
  roleTag: string;
  identifier: string;
  password: string;
  icon: React.ReactNode;
}

const DEV_DEMO_ACCOUNTS: DemoAccountHint[] = [
  {
    label: "Doctor Account",
    roleTag: "DOCTOR",
    identifier: "doctor@swasthsetu.demo",
    password: "DemoDoctor#2026",
    icon: <Stethoscope className="h-4 w-4 text-teal" />,
  },
  {
    label: "Supervisor Account",
    roleTag: "SUPERVISOR",
    identifier: "supervisor@swasthsetu.demo",
    password: "DemoSupervisor#2026",
    icon: <Users className="h-4 w-4 text-navy" />,
  },
];

interface LoginApiResponse {
  ok: boolean;
  redirectTo?: string;
  message?: string;
}

/**
 * Common login form shared by Doctor and Supervisor users.
 * Never allows client-side role selection; the authenticated account determines destination.
 */
export function LoginForm() {
  const router = useRouter();
  const { toast } = useToast();

  const [identifier, setIdentifier] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [fieldErrors, setFieldErrors] = React.useState<{
    identifier?: string;
    password?: string;
  }>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const showDevCredentials = publicConfig.appEnv !== "production";

  const validate = (): boolean => {
    const errors: { identifier?: string; password?: string } = {};
    if (!identifier.trim()) {
      errors.identifier = "Username or email is required.";
    }
    if (!password) {
      errors.password = "Password is required.";
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);

    if (!validate()) return;

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: identifier.trim(),
          password,
        }),
      });

      const data = (await response.json()) as LoginApiResponse;

      if (!response.ok || !data.ok || !data.redirectTo) {
        setFormError(data.message ?? "Unable to sign in with the provided credentials.");
        setIsSubmitting(false);
        return;
      }

      toast({
        title: "Signed in",
        description: "Redirecting to your authorized portal.",
        variant: "success",
      });

      router.push(data.redirectTo);
      router.refresh();
    } catch {
      setFormError("Network error while signing in. Please try again.");
      setIsSubmitting(false);
    }
  };

  const fillDemoAccount = (account: DemoAccountHint) => {
    setIdentifier(account.identifier);
    setPassword(account.password);
    setFieldErrors({});
    setFormError(null);
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-canvas px-4 py-10 sm:px-6">
      <div className="mx-auto w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-navy text-white shadow-sm">
            <HeartPulse className="h-6 w-6 text-teal-50" aria-hidden="true" />
          </div>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-ink">SwasthSetu</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Rural Healthcare Screening &amp; Care Coordination Portal
          </p>
        </div>

        {/* Main Login Card */}
        <Card className="shadow-sm">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Sign In</CardTitle>
              <Badge variant="navy" icon={<Lock className="h-3 w-3" />}>
                Role-Verified
              </Badge>
            </div>
            <CardDescription>
              Use your assigned credentials. Your account role determines your workspace.
            </CardDescription>
          </CardHeader>

          <form onSubmit={handleSubmit} noValidate>
            <CardContent className="space-y-4">
              {formError ? (
                <AlertBanner variant="critical" title="Sign-in failed" description={formError} />
              ) : null}

              <Input
                label="Username or Email"
                name="identifier"
                type="text"
                autoComplete="username"
                placeholder="e.g. doctor@swasthsetu.demo"
                required
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
                  if (fieldErrors.identifier) {
                    setFieldErrors((prev) => ({ ...prev, identifier: undefined }));
                  }
                }}
                error={fieldErrors.identifier}
              />

              <Input
                label="Password"
                name="password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                required
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) {
                    setFieldErrors((prev) => ({ ...prev, password: undefined }));
                  }
                }}
                error={fieldErrors.password}
              />

              <Button type="submit" variant="primary" className="w-full" isLoading={isSubmitting}>
                {isSubmitting ? "Signing in..." : "Sign In"}
              </Button>
            </CardContent>
          </form>
        </Card>

        {/* Development-Only Demo Credentials Box */}
        {showDevCredentials ? (
          <Card className="border-risk-warning-border bg-risk-warning-bg/30">
            <CardHeader className="border-risk-warning-border/60 py-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-sm text-risk-warning-text">
                  Development-Only Demo Credentials
                </CardTitle>
                <Badge variant="warning" icon={<ShieldCheck className="h-3 w-3" />}>
                  Not Production Security
                </Badge>
              </div>
              <CardDescription className="text-xs">
                Synthetic accounts for Phase 1 verification. Click to prefill credentials.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5 pt-3">
              {DEV_DEMO_ACCOUNTS.map((account) => (
                <div
                  key={account.roleTag}
                  className="flex flex-col gap-2 rounded-lg border border-border-subtle bg-surface p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-0.5 text-xs">
                    <div className="flex items-center gap-1.5 font-semibold text-ink">
                      {account.icon}
                      <span>{account.label}</span>
                      <Badge variant="neutral">{account.roleTag}</Badge>
                    </div>
                    <p className="font-mono text-[11px] text-ink-secondary truncate">
                      {account.identifier} / {account.password}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => fillDemoAccount(account)}
                  >
                    Fill
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        ) : null}

        <Card className="border-teal/30 bg-teal/5">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 py-3.5">
            <div className="flex items-center gap-2.5 text-xs">
              <Smartphone className="h-4 w-4 text-teal shrink-0" />
              <div>
                <p className="font-semibold text-ink">Testing on Laptop Localhost Only?</p>
                <p className="text-ink-secondary">
                  Open the browser ASHA Phone Emulator side-by-side with the Doctor Portal.
                </p>
              </div>
            </div>
            <Link
              href="/asha"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-hover transition-colors"
            >
              Open ASHA Emulator (/asha)
            </Link>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-ink-muted">
          SwasthSetu supports screening and care coordination; clinical decisions remain with
          qualified medical professionals.
        </p>
      </div>
    </div>
  );
}
