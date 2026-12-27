import { NextResponse } from "next/server";
import { uid } from "@/lib/admin-defaults";
import {
  ALLOWED_DOC_EXTENSIONS,
  ALLOWED_FILE_MIMES,
  ALLOWED_IMAGE_MIMES,
  MAX_CHAT_FILE_BYTES,
  canSendInGroup,
  getFileExtension,
} from "@/lib/chat-utils";
import {
  checkLiveAccountStatus,
  clearServerSessionCookie,
  fetchSupabaseState,
  getServerSession,
  isSupabaseConfigured,
  saveChatFile,
} from "@/lib/supabase-server";

export async function POST(request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const groupId = String(body?.groupId || "").trim();
    const name = String(body?.name || "file").trim().slice(0, 180);
    const mime = String(body?.mime || "application/octet-stream").trim().toLowerCase();
    const base64 = String(body?.base64 || "").trim();

    if (!groupId || !base64) {
      return NextResponse.json(
        { ok: false, error: "Missing group or file data." },
        { status: 400 }
      );
    }

    const state = await fetchSupabaseState();
    const statusCheck = checkLiveAccountStatus(state, session);
    if (!statusCheck.allowed) {
      await clearServerSessionCookie();
      return NextResponse.json(
        {
          ok: false,
          revoked: true,
          status: statusCheck.status,
          reason: statusCheck.reason,
          error: statusCheck.error,
        },
        { status: 403 }
      );
    }

    const group = (state.groups || []).find((g) => g.id === groupId);
    if (!group) {
      return NextResponse.json({ ok: false, error: "Group not found." }, { status: 404 });
    }
    if (!canSendInGroup(group, session.id, state)) {
      return NextResponse.json(
        {
          ok: false,
          error: group.onlyAdminsCanMessage
            ? "Only group admins can send files in this group."
            : "You are not a member of this group.",
        },
        { status: 403 }
      );
    }

    const ext = getFileExtension(name);
    const isImage = ALLOWED_IMAGE_MIMES.includes(mime);
    const isAllowedDoc =
      ALLOWED_FILE_MIMES.includes(mime) || ALLOWED_DOC_EXTENSIONS.includes(ext);

    if (!isImage && !isAllowedDoc) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Unsupported file type. Allowed: Images, PDF, Word (.doc/.docx), Excel (.xls/.xlsx), PowerPoint (.ppt/.pptx), CSV, TXT.",
        },
        { status: 400 }
      );
    }

    const approxBytes = Math.ceil((base64.length * 3) / 4);
    if (approxBytes > MAX_CHAT_FILE_BYTES) {
      return NextResponse.json(
        { ok: false, error: "File is too large. Maximum allowed size is 3 MB." },
        { status: 413 }
      );
    }

    const fileId = uid("cf");
    const kind = isImage ? "image" : "file";
    const safeMime = isImage ? mime : mime || "application/octet-stream";

    await saveChatFile(fileId, {
      id: fileId,
      groupId,
      uploadedBy: session.id,
      uploadedByName: session.name || "Member",
      name,
      mime: safeMime,
      kind,
      size: approxBytes,
      base64,
      createdAt: new Date().toISOString(),
    });

    return NextResponse.json({
      ok: true,
      attachment: {
        id: fileId,
        groupId,
        name,
        mime: safeMime,
        kind,
        size: approxBytes,
        url: `/api/chat/files/${fileId}`,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to upload file." },
      { status: 500 }
    );
  }
}
