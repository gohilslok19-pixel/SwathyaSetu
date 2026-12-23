import { NextResponse } from "next/server";
import { publicConfig } from "@/lib/env";
import { getServerBackendConfig } from "@/lib/serverConfig";

const DEMO_VILLAGE_ID = "00000000-0000-4000-9000-000000000020";
const DEMO_DEVICE_UUID = "22222222-2222-4222-8222-222222222600";

function isSimulatorAllowed(): boolean {
  return publicConfig.dataMode === "api" && publicConfig.appEnv !== "production";
}

async function getAshaAccessToken(backendApiUrl: string): Promise<string> {
  const loginRes = await fetch(`${backendApiUrl}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      identifier: "asha.kavita@swasthsetu.demo",
      password: "DemoAsha#2026",
      surface: "ANDROID",
    }),
    cache: "no-store",
  });
  const payload = (await loginRes.json().catch(() => null)) as {
    ok?: boolean;
    data?: { accessToken?: string };
    error?: { message?: string };
  } | null;

  if (!loginRes.ok || !payload?.ok || !payload.data?.accessToken) {
    throw new Error(payload?.error?.message ?? "Unable to authenticate ASHA demo worker on backend.");
  }
  return payload.data.accessToken;
}

export async function GET() {
  if (!isSimulatorAllowed()) {
    return NextResponse.json(
      { ok: false, error: { code: "FORBIDDEN", message: "ASHA web simulator is disabled in production." } },
      { status: 403 }
    );
  }

  try {
    const { backendApiUrl } = getServerBackendConfig();
    const token = await getAshaAccessToken(backendApiUrl);
    const headers = { Authorization: `Bearer ${token}` };

    const [membersRes, alertsRes, rulesRes] = await Promise.all([
      fetch(`${backendApiUrl}/api/v1/patients/villages/${DEMO_VILLAGE_ID}/members?page=1&pageSize=30`, {
        headers,
        cache: "no-store",
      }),
      fetch(`${backendApiUrl}/api/v1/alerts/priority?status=PENDING`, {
        headers,
        cache: "no-store",
      }),
      fetch(`${backendApiUrl}/api/v1/rules/active`, {
        headers,
        cache: "no-store",
      }),
    ]);

    const membersJson = (await membersRes.json().catch(() => null)) as {
      ok?: boolean;
      data?: { items?: unknown[] };
    } | null;
    const alertsJson = (await alertsRes.json().catch(() => null)) as {
      ok?: boolean;
      data?: { items?: unknown[] };
    } | null;
    const rulesJson = (await rulesRes.json().catch(() => null)) as {
      ok?: boolean;
      data?: unknown;
    } | null;

    return NextResponse.json({
      ok: true,
      data: {
        worker: {
          id: "00000000-0000-4000-8000-000000000301",
          fullName: "Kavita Demo Worker",
          workerCode: "ASHA-DEMO-01",
          villageId: DEMO_VILLAGE_ID,
          villageName: "Devpur Demo Village",
          phcName: "PHC Devpur Demo",
          deviceId: DEMO_DEVICE_UUID,
        },
        members: membersJson?.data?.items ?? [],
        priorityAlerts: alertsJson?.data?.items ?? [],
        ruleStatus: rulesJson?.data ?? null,
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "BACKEND_UNAVAILABLE",
          message: err instanceof Error ? err.message : "Failed to connect to SwasthSetu backend.",
        },
      },
      { status: 502 }
    );
  }
}

export async function POST(request: Request) {
  if (!isSimulatorAllowed()) {
    return NextResponse.json(
      { ok: false, error: { code: "FORBIDDEN", message: "ASHA web simulator is disabled in production." } },
      { status: 403 }
    );
  }

  let body: { action?: string; visit?: unknown; items?: unknown[]; clientBatchUuid?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { ok: false, error: { code: "VALIDATION_ERROR", message: "Invalid JSON body." } },
      { status: 400 }
    );
  }

  try {
    const { backendApiUrl } = getServerBackendConfig();
    const token = await getAshaAccessToken(backendApiUrl);

    if (body.action === "evaluate") {
      const upstream = await fetch(`${backendApiUrl}/api/v1/rules/evaluate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          evaluationMode: "SANDBOX_PREVIEW",
          evaluationSource: "LOCAL_DEVICE",
          visit: body.visit,
        }),
        cache: "no-store",
      });
      const text = await upstream.text();
      return new NextResponse(text, {
        status: upstream.status,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (body.action === "sync_batch") {
      const upstream = await fetch(`${backendApiUrl}/api/v1/sync/batches`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          clientBatchUuid: body.clientBatchUuid ?? crypto.randomUUID(),
          deviceUuid: DEMO_DEVICE_UUID,
          clientAppVersion: "1.0.0-localhost-emu",
          batchCreatedAtUtc: new Date().toISOString(),
          items: Array.isArray(body.items) ? body.items : [],
        }),
        cache: "no-store",
      });
      const text = await upstream.text();
      return new NextResponse(text, {
        status: upstream.status,
        headers: { "Content-Type": "application/json" },
      });
    }

    return NextResponse.json(
      { ok: false, error: { code: "VALIDATION_ERROR", message: "Unsupported action." } },
      { status: 400 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "SYNC_ERROR",
          message: err instanceof Error ? err.message : "Backend communication error.",
        },
      },
      { status: 502 }
    );
  }
}
