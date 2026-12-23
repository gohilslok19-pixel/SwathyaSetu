import { NextResponse } from "next/server";
import { fetchLiveNotificationsForSession } from "@/lib/liveNotifications";
import { getServerSession } from "@/lib/serverAuth";

export async function GET() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ ok: false, message: "Authentication required." }, { status: 401 });
  }

  const notifications = await fetchLiveNotificationsForSession(session.user.role);
  return NextResponse.json({
    ok: true,
    notifications,
  });
}
