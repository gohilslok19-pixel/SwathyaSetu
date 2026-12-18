import { NextResponse, type NextRequest } from "next/server";
import { getDefaultRouteForRole } from "@/features/auth/permissions";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/session";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  const isDoctorRoute = pathname === "/doctor" || pathname.startsWith("/doctor/");
  const isSupervisorRoute = pathname === "/supervisor" || pathname.startsWith("/supervisor/");

  if ((isDoctorRoute || isSupervisorRoute) && !session) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (pathname === "/login" && session) {
    return NextResponse.redirect(new URL(getDefaultRouteForRole(session.user.role), request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/login", "/doctor/:path*", "/supervisor/:path*"],
};
