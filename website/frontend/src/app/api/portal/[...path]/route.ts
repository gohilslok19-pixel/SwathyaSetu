import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/serverAuth";
import { BACKEND_TOKEN_COOKIE_NAME, getServerBackendConfig } from "@/lib/serverConfig";

async function proxyToBackend(
  request: Request,
  context: { params: Promise<{ path: string[] }> }
): Promise<NextResponse> {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      { ok: false, error: { code: "UNAUTHENTICATED", message: "Authentication required." } },
      { status: 401 }
    );
  }

  const cookieStore = await cookies();
  const backendToken = cookieStore.get(BACKEND_TOKEN_COOKIE_NAME)?.value;
  if (!backendToken) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "BACKEND_SESSION_MISSING",
          message: "Backend session expired. Please sign in again.",
        },
      },
      { status: 401 }
    );
  }

  const { path } = await context.params;
  const cleanSegments = path.map((seg) => encodeURIComponent(seg)).join("/");
  const incomingUrl = new URL(request.url);
  const { backendApiUrl } = getServerBackendConfig();
  const targetUrl = `${backendApiUrl}/api/v1/${cleanSegments}${incomingUrl.search}`;

  const method = request.method.toUpperCase();
  const hasBody = method !== "GET" && method !== "HEAD";
  const rawBody = hasBody ? await request.text() : undefined;

  try {
    const fwdFor = request.headers.get("x-forwarded-for");
    const upstream = await fetch(targetUrl, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${backendToken}`,
        ...(fwdFor ? { "X-Forwarded-For": fwdFor } : {}),
      },
      body: hasBody && rawBody ? rawBody : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(25_000),
    });

    const text = await upstream.text();
    return new NextResponse(text, {
      status: upstream.status,
      headers: {
        "Content-Type": upstream.headers.get("content-type") ?? "application/json",
      },
    });
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "BACKEND_UNAVAILABLE",
          message: "Unable to communicate with SwasthSetu backend service.",
        },
      },
      { status: 502 }
    );
  }
}

export const GET = proxyToBackend;
export const POST = proxyToBackend;
export const PATCH = proxyToBackend;
export const PUT = proxyToBackend;
export const DELETE = proxyToBackend;
