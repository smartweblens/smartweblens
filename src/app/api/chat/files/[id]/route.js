import { NextResponse } from "next/server";
import { isGroupMember } from "@/lib/chat-utils";
import {
  checkLiveAccountStatus,
  clearServerSessionCookie,
  fetchSupabaseState,
  getChatFile,
  getServerSession,
  isSupabaseConfigured,
} from "@/lib/supabase-server";

export async function GET(request, { params }) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ ok: false, error: "Supabase is not configured." }, { status: 503 });
  }

  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const fileId = String(id || "").trim();
  if (!fileId || !/^[a-zA-Z0-9_-]+$/.test(fileId)) {
    return NextResponse.json({ ok: false, error: "Invalid file ID." }, { status: 400 });
  }

  try {
    const state = await fetchSupabaseState();
    const statusCheck = checkLiveAccountStatus(state, session);
    if (!statusCheck.allowed) {
      await clearServerSessionCookie();
      return NextResponse.json({ ok: false, error: statusCheck.error }, { status: 403 });
    }

    const file = await getChatFile(fileId);
    if (!file || !file.base64) {
      return NextResponse.json({ ok: false, error: "File not found." }, { status: 404 });
    }

    const group = (state.groups || []).find((g) => g.id === file.groupId);
    if (!group || !isGroupMember(group, session.id, state)) {
      return NextResponse.json(
        { ok: false, error: "You do not have access to this file." },
        { status: 403 }
      );
    }

    const buffer = Buffer.from(file.base64, "base64");
    const forceDownload = request.nextUrl.searchParams.get("download") === "1";
    const safeName = String(file.name || "attachment").replace(/["\r\n]/g, "_");
    const disposition =
      forceDownload || file.kind !== "image"
        ? `attachment; filename="${safeName}"`
        : `inline; filename="${safeName}"`;

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": file.mime || "application/octet-stream",
        "Content-Length": String(buffer.length),
        "Content-Disposition": disposition,
        "Cache-Control": "private, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to retrieve file." },
      { status: 500 }
    );
  }
}
