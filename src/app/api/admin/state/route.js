import { NextResponse } from "next/server";
import {
  fetchSupabaseState,
  getServerSession,
  isSupabaseConfigured,
  prepareStatePasswordsForSave,
  sanitizeStateForSession,
  saveSupabaseState,
} from "@/lib/supabase-server";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { ok: false, configured: false, error: "Supabase is not configured yet." },
      { status: 503 }
    );
  }

  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ ok: false, configured: true, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const state = await fetchSupabaseState();
    return NextResponse.json({
      ok: true,
      configured: true,
      session,
      state: sanitizeStateForSession(state, session),
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, configured: true, error: err?.message || "Failed to load state" },
      { status: 500 }
    );
  }
}

export async function PUT(request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { ok: false, configured: false, error: "Supabase is not configured yet." },
      { status: 503 }
    );
  }

  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ ok: false, configured: true, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const incoming = body?.state;
    if (!incoming || typeof incoming !== "object") {
      return NextResponse.json({ ok: false, error: "Invalid state payload" }, { status: 400 });
    }

    const existing = await fetchSupabaseState();
    const isAdmin = session.userType === "admin";
    let merged;
    let keysToWrite;

    if (isAdmin) {
      merged = prepareStatePasswordsForSave({ ...existing, ...incoming }, existing);
      keysToWrite = Object.keys(incoming);
    } else {
      // Server-side RBAC: non-admin can NEVER overwrite attendance, employees, interns, or settings
      const perms = new Set(session.permissions || []);
      merged = { ...existing };
      keysToWrite = [];

      const allowedMap = [
        ["blogs", "blogs"],
        ["leads", "leads"],
        ["chat", "groups"],
        ["chat", "messages"],
        ["notices", "notices"],
        ["reminders", "reminders"],
        ["work", "tasks"],
        ["work", "clients"],
        ["work", "onboardingLinks"],
        ["work", "invoices"],
        ["work", "quotations"],
        ["quotations", "quotations"],
        ["invoices", "invoices"],
        ["documents", "documents"],
      ];

      for (const [perm, key] of allowedMap) {
        if (perms.has(perm) && incoming[key] !== undefined) {
          merged[key] = incoming[key];
          keysToWrite.push(key);
        }
      }

      if (incoming.activity !== undefined) {
        merged.activity = incoming.activity;
        keysToWrite.push("activity");
      }
    }

    if (keysToWrite.length > 0) {
      await saveSupabaseState(merged, keysToWrite);
    }

    return NextResponse.json({
      ok: true,
      configured: true,
      state: sanitizeStateForSession(merged, session),
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, configured: true, error: err?.message || "Failed to save state" },
      { status: 500 }
    );
  }
}

