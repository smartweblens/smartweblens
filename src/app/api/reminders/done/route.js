import { NextResponse } from "next/server";
import { isGroupAssignee, isReminderVisibleToUser } from "@/lib/reminder-utils";
import {
  fetchSupabaseState,
  getServerSession,
  isSupabaseConfigured,
  saveSupabaseState,
} from "@/lib/supabase-server";

export const dynamic = "force-dynamic";

export async function POST(req) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { ok: false, configured: false, error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const session = await getServerSession();
  if (!session?.id) {
    return NextResponse.json(
      { ok: false, error: "Authentication required." },
      { status: 401 }
    );
  }

  try {
    const body = await req.json().catch(() => ({}));
    const reminderId = String(body?.id || "").trim();
    const markDone = Boolean(body?.done);

    if (!reminderId) {
      return NextResponse.json({ ok: false, error: "Reminder ID required." }, { status: 400 });
    }

    const state = await fetchSupabaseState();
    const existing = Array.isArray(state.reminders) ? state.reminders : [];
    let found = false;

    const nextReminders = existing.map((r) => {
      if (!r || r.id !== reminderId) return r;
      if (!isReminderVisibleToUser(r, session, state)) return r;
      found = true;
      if (isGroupAssignee(r)) {
        const doneBy = Array.isArray(r.doneByIds) ? r.doneByIds : [];
        const nextDoneBy = markDone
          ? Array.from(new Set([...doneBy, session.id]))
          : doneBy.filter((id) => id !== session.id);
        return { ...r, doneByIds: nextDoneBy };
      }
      return { ...r, done: markDone };
    });

    if (!found) {
      return NextResponse.json({ ok: false, error: "Reminder not found." }, { status: 404 });
    }

    await saveSupabaseState({ ...state, reminders: nextReminders }, ["reminders"]);
    const visibleReminders = nextReminders.filter((r) =>
      isReminderVisibleToUser(r, session, state)
    );
    return NextResponse.json({ ok: true, reminders: visibleReminders });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to update reminder." },
      { status: 500 }
    );
  }
}
