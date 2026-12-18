"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Users,
} from "lucide-react";
import {
  AlertBanner,
  Badge,
  Button,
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
    label: "PHC Doctor Portal",
    roleTag: "DOCTOR",
    identifier: "doctor@swasthsetu.demo",
    password: "DemoDoctor#2026",
    icon: <Stethoscope className="h-4 w-4 text-teal" />,
  },
  {
    label: "Block Supervisor Portal",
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
 * Shared split-screen login portal for PHC Medical Officers and Block Supervisors.
 * Routes automatically based on server-verified role.
 */
export function LoginForm() {
  const router = useRouter();
  const { toast } = useToast();

  const [identifier, setIdentifier] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [rememberSession, setRememberSession] = React.useState(true);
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
        description: "Routing to your authorized SwasthSetu workspace.",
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
    <main className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-surface">
      {/* Left Branding & Rural Field Hero Panel (6 cols) */}
      <section className="lg:col-span-6 bg-teal-subtle/60 border-b lg:border-b-0 lg:border-r border-border-subtle p-6 lg:p-10 flex flex-col justify-between gap-8">
        <header className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal text-white shadow-xs">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <span className="block font-display text-lg font-bold text-ink">SwasthSetu</span>
            <span className="block text-xs font-medium text-ink-muted">
              Rural Health Coordination Platform
            </span>
          </div>
        </header>

        <div className="mx-auto w-full max-w-lg space-y-6">
          <div className="overflow-hidden rounded-2xl border border-border-subtle bg-surface p-3 shadow-xs">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/login-hero.jpg"
              alt="ASHA worker connecting rural family healthcare to Primary Health Centre doctors"
              className="aspect-[4/3] w-full rounded-xl object-cover"
            />
          </div>

          <div className="space-y-2">
            <h1 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              Connected Care. Healthier Villages.
            </h1>
            <p className="text-sm leading-relaxed text-ink-secondary sm:text-base">
              Offline-first community screening synchronized from village ASHA workers to PHC
              Medical Officers and Block Supervisors.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-border-subtle bg-surface p-3.5">
              <UserCheck className="mb-1.5 h-5 w-5 text-teal" aria-hidden="true" />
              <p className="text-xs font-semibold text-ink">Offline-First Sync</p>
              <p className="mt-0.5 text-xs text-ink-muted">
                Field screening queues sync automatically.
              </p>
            </div>
            <div className="rounded-xl border border-border-subtle bg-surface p-3.5">
              <Stethoscope className="mb-1.5 h-5 w-5 text-teal" aria-hidden="true" />
              <p className="text-xs font-semibold text-ink">Risk Triage</p>
              <p className="mt-0.5 text-xs text-ink-muted">
                Priority flags for PHC Medical Officers.
              </p>
            </div>
            <div className="rounded-xl border border-border-subtle bg-surface p-3.5">
              <Activity className="mb-1.5 h-5 w-5 text-teal" aria-hidden="true" />
              <p className="text-xs font-semibold text-ink">Block Signals</p>
              <p className="mt-0.5 text-xs text-ink-muted">Coverage &amp; outbreak readiness.</p>
            </div>
          </div>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
          <span>Prototype · Synthetic demo environment</span>
          <span className="font-medium">v2.4 · District Health Grid</span>
        </footer>
      </section>

      {/* Right Shared Credential Form Panel (6 cols) */}
      <section className="lg:col-span-6 flex items-center justify-center p-6 lg:p-10 bg-surface">
        <div className="w-full max-w-md space-y-6">
          <div className="space-y-2">
            <Badge variant="teal" icon={<ShieldCheck className="h-3.5 w-3.5" />}>
              AUTHORIZED MEDICAL &amp; OPERATIONS PORTAL
            </Badge>
            <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
              Welcome back
            </h2>
            <p className="text-sm text-ink-secondary">
              Sign in with your PHC or Block credentials. Your workspace opens automatically based
              on your server-verified role.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {formError ? (
              <AlertBanner variant="critical" title="Sign-in failed" description={formError} />
            ) : null}

            <div className="space-y-1.5">
              <label htmlFor="identifier" className="block text-sm font-medium text-ink">
                Email or Username
              </label>
              <input
                id="identifier"
                name="identifier"
                type="text"
                autoComplete="username"
                placeholder="doctor@swasthsetu.demo or supervisor@swasthsetu.demo"
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
                  if (fieldErrors.identifier) {
                    setFieldErrors((prev) => ({ ...prev, identifier: undefined }));
                  }
                }}
                className="w-full rounded-xl border border-border-subtle bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:bg-surface focus:border-teal focus:outline-none focus:ring-2 focus:ring-teal/20"
              />
              {fieldErrors.identifier ? (
                <p className="text-xs font-medium text-risk-critical-text">
                  {fieldErrors.identifier}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="password" className="block text-sm font-medium text-ink">
                  Password
                </label>
                <span className="text-xs font-medium text-teal">PHC IT Managed</span>
              </div>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) {
                      setFieldErrors((prev) => ({ ...prev, password: undefined }));
                    }
                  }}
                  className="w-full rounded-xl border border-border-subtle bg-canvas px-3.5 py-2.5 pr-11 text-sm text-ink placeholder:text-ink-muted focus:bg-surface focus:border-teal focus:outline-none focus:ring-2 focus:ring-teal/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {fieldErrors.password ? (
                <p className="text-xs font-medium text-risk-critical-text">
                  {fieldErrors.password}
                </p>
              ) : null}
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-ink-secondary cursor-pointer">
              <input
                type="checkbox"
                checked={rememberSession}
                onChange={(e) => setRememberSession(e.target.checked)}
                className="rounded border-border-strong text-teal focus:ring-teal"
              />
              <span>Remember this session on trusted PHC workstation</span>
            </label>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full"
              isLoading={isSubmitting}
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              {isSubmitting ? "Verifying session..." : "Sign In"}
            </Button>
          </form>

          {showDevCredentials ? (
            <div className="rounded-2xl border border-border-subtle bg-canvas p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  Synthetic Demo Accounts
                </p>
                <Badge variant="warning">Dev Quick Fill</Badge>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {DEV_DEMO_ACCOUNTS.map((account) => (
                  <button
                    key={account.roleTag}
                    type="button"
                    onClick={() => fillDemoAccount(account)}
                    className="flex items-center gap-2.5 rounded-xl border border-border-subtle bg-surface px-3 py-2 text-left hover:border-teal/40 hover:bg-teal-subtle/30 transition-colors cursor-pointer"
                  >
                    {account.icon}
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-ink">{account.label}</p>
                      <p className="truncate font-mono text-[11px] text-ink-muted">
                        {account.identifier}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="flex items-start gap-2.5 rounded-xl border border-border-subtle bg-canvas p-3.5 text-xs text-ink-secondary">
            <Lock className="h-4 w-4 shrink-0 text-teal mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold text-ink">Role-based access enforced server-side</p>
              <p className="mt-0.5">
                Patient-level clinical profiles remain restricted to authorized Medical Officers;
                Supervisor views use operational aggregates.
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
