import { NextResponse } from "next/server";
import { uid } from "@/lib/admin-defaults";
import { isEmailConfigured, sendOnboardingEmail } from "@/lib/email-server";
import {
  fetchSupabaseState,
  getServerSession,
  isSupabaseConfigured,
  saveSupabaseState,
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

  if (!isEmailConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        configured: false,
        error: "Email service not configured. Add SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS in Vercel Environment Variables.",
      },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const token = String(body?.token || "").trim();
    const email = String(body?.email || "").trim().toLowerCase();
    const recipientName = String(body?.recipientName || "").trim();
    const kind = ["client", "employee", "intern"].includes(body?.kind)
      ? body.kind
      : "client";
    const expiresAt = body?.expiresAt || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    if (!token) {
      return NextResponse.json({ ok: false, error: "Missing onboarding link token." }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ ok: false, error: "Please enter a valid recipient email address." }, { status: 400 });
    }

    const isAdmin = session.userType === "admin";
    const perms = new Set(session.permissions || []);
    if (!isAdmin && !(kind === "client" && perms.has("work"))) {
      return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
    }

    // Build canonical public URL so link never points to admin subdomain
    const url = `https://smartweblens.in/onboarding/${encodeURIComponent(token)}`;

    const db = await fetchSupabaseState();
    const existingIdx = (db.onboardingLinks || []).findIndex((l) => l.token === token);
    const existingLink = existingIdx !== -1 ? db.onboardingLinks[existingIdx] : null;
    if (existingLink?.used) {
      return NextResponse.json(
        { ok: false, error: "This onboarding link has already been submitted." },
        { status: 410 }
      );
    }

    await sendOnboardingEmail({
      to: email,
      recipientName: recipientName || existingLink?.label || "",
      kind: existingLink?.kind || kind,
      url,
      expiresAt: existingLink?.expiresAt || expiresAt,
    });

    const nowIso = new Date().toISOString();
    const nextLinks = (db.onboardingLinks || []).map((l, i) =>
      i === existingIdx ? { ...l, sentToEmail: email, sentAt: nowIso } : l
    );
    const nextActivity = [
      {
        id: uid("act"),
        actor: session.name || "Admin",
        type: "Email",
        message: `Sent ${kind} onboarding link via email to ${email}.`,
        createdAt: nowIso,
      },
      ...(db.activity || []),
    ].slice(0, 120);

    await saveSupabaseState(
      {
        ...db,
        onboardingLinks: existingIdx !== -1 ? nextLinks : db.onboardingLinks || [],
        activity: nextActivity,
      },
      existingIdx !== -1 ? ["onboardingLinks", "activity"] : ["activity"]
    );

    return NextResponse.json({ ok: true, sentTo: email });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to send email. Check SMTP settings." },
      { status: 500 }
    );
  }
}
