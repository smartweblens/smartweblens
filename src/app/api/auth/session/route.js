import { NextResponse } from "next/server";
import {
  checkLiveAccountStatus,
  clearServerSessionCookie,
  fetchSupabaseState,
  getServerSession,
  isSupabaseConfigured,
} from "@/lib/supabase-server";

export async function GET() {
  const configured = isSupabaseConfigured();
  if (!configured) {
    return NextResponse.json({ configured: false, session: null });
  }
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ configured: true, session: null });
  }
  if (session.userType !== "admin") {
    try {
      const state = await fetchSupabaseState();
      const check = checkLiveAccountStatus(state, session);
      if (!check.allowed) {
        await clearServerSessionCookie();
        return NextResponse.json({
          configured: true,
          session: null,
          revoked: true,
          status: check.status,
          reason: check.reason,
          error: check.error,
        });
      }
      return NextResponse.json({
        configured: true,
        session: {
          ...session,
          permissions: check.permissions,
          name: check.name || session.name,
          role: check.role || session.role,
        },
      });
    } catch {
      return NextResponse.json({ configured: true, session });
    }
  }
  return NextResponse.json({ configured: true, session });
}

