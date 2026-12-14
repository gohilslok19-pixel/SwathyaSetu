import { NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, SESSION_TTL_SECONDS, signSessionToken } from "@/lib/session";
import { getAuthService } from "@/services";

interface LoginPayload {
  identifier?: unknown;
  password?: unknown;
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

  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });

  return response;
}
