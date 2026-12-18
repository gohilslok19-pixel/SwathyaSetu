import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/serverAuth";
import { getAuthService } from "@/services";

export async function GET() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      { ok: false, message: "Authentication required." },
      { status: 401 }
    );
  }

  const notifications = await getAuthService().getNotificationsForRole(session.user.role);
  return NextResponse.json({
    ok: true,
    notifications,
  });
}
