import { NextResponse } from "next/server";
import type { AuthUser } from "@/features/auth/types";
import { publicConfig } from "@/lib/env";
import { BACKEND_TOKEN_COOKIE_NAME, getServerBackendConfig } from "@/lib/serverConfig";
import { SESSION_COOKIE_NAME, SESSION_TTL_SECONDS, signSessionToken } from "@/lib/session";
import { getAuthService } from "@/services";

interface LoginPayload {
  identifier?: unknown;
  password?: unknown;
}

interface BackendLoginEnvelope {
  ok: boolean;
  data?: {
    accessToken?: string;
    user?: {
      id: string;
      fullName: string;
      email?: string;
      roles?: string[];
      assignedPhcIds?: string[];
      assignedVillageIds?: string[];
    };
  };
  error?: { code?: string; message?: string };
}

export async function POST(request: Request) {
  let body: LoginPayload;
  try {
    body = (await request.json()) as LoginPayload;
  } catch {
    return NextResponse.json(
      { ok: false, code: "VALIDATION_ERROR", message: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  // Strictly extract credentials only; never accept client-supplied role or user ID.
  const identifier = typeof body.identifier === "string" ? body.identifier : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (publicConfig.dataMode === "api") {
    if (!identifier.trim() || !password) {
      return NextResponse.json(
        { ok: false, code: "VALIDATION_ERROR", message: "Identifier and password are required." },
        { status: 400 }
      );
    }

    const { backendApiUrl } = getServerBackendConfig();
    let backendRes: Response;
    try {
      const fwdFor = request.headers.get("x-forwarded-for");
      backendRes = await fetch(`${backendApiUrl}/api/v1/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(fwdFor ? { "X-Forwarded-For": fwdFor } : {}),
        },
        body: JSON.stringify({ identifier, password, surface: "ANDROID" }),
        signal: AbortSignal.timeout(20_000),
      });
    } catch {
      return NextResponse.json(
        {
          ok: false,
          code: "BACKEND_UNREACHABLE",
          message: "Unable to reach SwasthSetu backend authentication service.",
        },
        { status: 502 }
      );
    }

    const envelope = (await backendRes.json().catch(() => null)) as BackendLoginEnvelope | null;
    if (!backendRes.ok || !envelope?.ok || !envelope.data?.accessToken || !envelope.data.user) {
      return NextResponse.json(
        {
          ok: false,
          code: envelope?.error?.code ?? "AUTHENTICATION_FAILED",
          message: envelope?.error?.message ?? "Invalid credentials.",
        },
        { status: backendRes.status === 401 ? 401 : 400 }
      );
    }

    const bUser = envelope.data.user;
    const mappedRole = bUser.roles?.includes("DOCTOR") ? "DOCTOR" : "SUPERVISOR";
    const sessionUser: AuthUser = {
      id: bUser.id,
      username: identifier,
      email: bUser.email ?? identifier,
      fullName: bUser.fullName,
      role: mappedRole,
      title: mappedRole === "DOCTOR" ? "PHC Medical Officer" : "Block / ANM Supervisor",
      facilityName: "Assigned PHC / Block",
      scopeLabel: `${bUser.assignedVillageIds?.length ?? 0} assigned village(s)`,
      isDemoUser: publicConfig.enableDemoBanner,
    };

    const redirectTo = mappedRole === "DOCTOR" ? "/doctor" : "/supervisor";
    const token = await signSessionToken(sessionUser);
    const response = NextResponse.json({ ok: true, user: sessionUser, redirectTo });

    const useSecureCookies =
      process.env.NODE_ENV === "production" &&
      (request.headers.get("x-forwarded-proto") === "https" ||
        request.url.startsWith("https://"));

    response.cookies.set({
      name: SESSION_COOKIE_NAME,
      value: token,
      httpOnly: true,
      sameSite: "lax",
      secure: useSecureCookies,
      path: "/",
      maxAge: SESSION_TTL_SECONDS,
    });
    response.cookies.set({
      name: BACKEND_TOKEN_COOKIE_NAME,
      value: envelope.data.accessToken,
      httpOnly: true,
      sameSite: "lax",
      secure: useSecureCookies,
      path: "/",
      maxAge: SESSION_TTL_SECONDS,
    });

    return response;
  }

  const authService = getAuthService();
  const result = await authService.login({ identifier, password });

  if (!result.ok) {
    const status = result.code === "VALIDATION_ERROR" ? 400 : 401;
    return NextResponse.json(result, { status });
  }

  const token = await signSessionToken(result.user);
  const response = NextResponse.json({
    ok: true,
    user: result.user,
    redirectTo: result.redirectTo,
  });

  const useSecureCookies =
    process.env.NODE_ENV === "production" &&
    (request.headers.get("x-forwarded-proto") === "https" ||
      request.url.startsWith("https://"));

  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: useSecureCookies,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });

  return response;
}
