import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { BACKEND_TOKEN_COOKIE_NAME, getServerBackendConfig } from "@/lib/serverConfig";
import { SESSION_COOKIE_NAME } from "@/lib/session";

export async function POST(request: Request) {
  const cookieStore = await cookies();
  const backendToken = cookieStore.get(BACKEND_TOKEN_COOKIE_NAME)?.value;
  if (backendToken) {
    const { backendApiUrl } = getServerBackendConfig();
    await fetch(`${backendApiUrl}/api/v1/auth/logout`, {
      method: "POST",
      headers: { Authorization: `Bearer ${backendToken}` },
    }).catch(() => undefined);
  }

  const useSecureCookies =
    process.env.NODE_ENV === "production" &&
    (request.headers.get("x-forwarded-proto") === "https" ||
      request.url.startsWith("https://"));

  const response = NextResponse.json({ ok: true });
  for (const name of [SESSION_COOKIE_NAME, BACKEND_TOKEN_COOKIE_NAME]) {
    response.cookies.set({
      name,
      value: "",
      httpOnly: true,
      sameSite: "lax",
      secure: useSecureCookies,
      path: "/",
      maxAge: 0,
    });
  }
  return response;
}
