import { NextResponse } from "next/server";
import { isNoticeVisibleToUser } from "@/lib/notice-utils";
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
    const markAll = Boolean(body?.all);
    const idSet = new Set(
      Array.isArray(body?.noticeIds)
        ? body.noticeIds.map((x) => String(x || "")).filter(Boolean)
        : []
    );

    if (!markAll && idSet.size === 0) {
      return NextResponse.json({ ok: true, updated: 0 });
    }

    const state = await fetchSupabaseState();
    const existing = Array.isArray(state.notices) ? state.notices : [];
    let updated = 0;

    const nextNotices = existing.map((n) => {
      if (!n || !n.id) return n;
      if (!isNoticeVisibleToUser(n, session, state)) return n;
      if (!markAll && !idSet.has(n.id)) return n;
      const readBy = Array.isArray(n.readByIds) ? n.readByIds : [];
      if (readBy.includes(session.id)) return n;
      updated += 1;
      return {
        ...n,
        readByIds: Array.from(new Set([...readBy, session.id])),
      };
    });

    if (updated > 0) {
      await saveSupabaseState({ ...state, notices: nextNotices }, ["notices"]);
    }

    const visibleNotices = nextNotices.filter((n) =>
      isNoticeVisibleToUser(n, session, state)
    );
    return NextResponse.json({ ok: true, updated, notices: visibleNotices });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to update read status." },
      { status: 500 }
    );
  }
}
