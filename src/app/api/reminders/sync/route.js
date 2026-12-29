import { NextResponse } from "next/server";
import {
  fetchRemindersSyncFromSupabase,
  getServerSession,
  isSupabaseConfigured,
} from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

export async function GET(req) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { ok: false, configured: false, error: "Supabase is not configured." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  const session = await getServerSession();
  if (!session?.id) {
    return NextResponse.json(
      { ok: false, error: "Authentication required." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const { searchParams } = new URL(req.url);
    const since = String(searchParams.get("since") || "").trim();
    const result = await fetchRemindersSyncFromSupabase(session, since);

    if (result.unchanged) {
      return NextResponse.json(
        {
          ok: true,
          unchanged: true,
          version: result.version,
          serverTime: Date.now(),
        },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        unchanged: false,
        version: result.version,
        reminders: result.reminders,
        serverTime: Date.now(),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to sync reminders." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
