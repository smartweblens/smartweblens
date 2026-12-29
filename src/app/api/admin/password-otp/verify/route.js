import { NextResponse } from "next/server";
import { uid } from "@/lib/admin-defaults";
import {
  clearAdminOtp,
  fetchSupabaseState,
  getAdminOtp,
  getServerSession,
  hashPassword,
  isSupabaseConfigured,
  saveAdminOtp,
  saveSupabaseState,
  verifyPassword,
} from "@/lib/supabase-server";

const MAX_ATTEMPTS = 5;

export async function POST(request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const session = await getServerSession();
  if (!session || session.userType !== "admin") {
    return NextResponse.json(
      { ok: false, error: "Only Super Admin can change these credentials." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const otp = String(body?.otp || "").replace(/\D/g, "").trim();
    const newPassword = String(body?.newPassword || "");

    if (!/^\d{6}$/.test(otp)) {
      return NextResponse.json(
        { ok: false, error: "Please enter the 6-digit OTP sent to your email." },
        { status: 400 }
      );
    }

    if (!newPassword || newPassword.length < 8) {
      return NextResponse.json(
        { ok: false, error: "New password must be at least 8 characters long." },
        { status: 400 }
      );
    }

    const storedOtp = await getAdminOtp();
    if (!storedOtp || !storedOtp.otpHash) {
      return NextResponse.json(
        { ok: false, error: "No active OTP found. Please request a new OTP." },
        { status: 400 }
      );
    }

    if (Date.now() > Number(storedOtp.expiresAt || 0)) {
      await clearAdminOtp();
      return NextResponse.json(
        { ok: false, error: "OTP has expired. Please request a new OTP." },
        { status: 400 }
      );
    }

    const attempts = Number(storedOtp.attempts || 0);
    if (attempts >= MAX_ATTEMPTS) {
      await clearAdminOtp();
      return NextResponse.json(
        { ok: false, error: "Too many wrong attempts. Please request a new OTP." },
        { status: 429 }
      );
    }

    const valid = verifyPassword(otp, storedOtp.otpHash);
    if (!valid) {
      const nextAttempts = attempts + 1;
      if (nextAttempts >= MAX_ATTEMPTS) {
        await clearAdminOtp();
        return NextResponse.json(
          { ok: false, error: "Too many wrong attempts. OTP invalidated — please request a new one." },
          { status: 429 }
        );
      }
      await saveAdminOtp({ ...storedOtp, attempts: nextAttempts });
      return NextResponse.json(
        {
          ok: false,
          error: `Invalid OTP code. ${MAX_ATTEMPTS - nextAttempts} attempt${MAX_ATTEMPTS - nextAttempts === 1 ? "" : "s"} remaining.`,
        },
        { status: 400 }
      );
    }

    // OTP verified! Consume immediately (single use)
    await clearAdminOtp();

    const db = await fetchSupabaseState();
    // Super Admin login email is locked to DB-only changes — update password strictly
    const nextSettings = {
      ...(db.settings || {}),
      adminPassword: hashPassword(newPassword),
    };

    const nowIso = new Date().toISOString();
    const nextActivity = [
      {
        id: uid("act"),
        actor: session.name || "Super Admin",
        type: "Auth",
        message: "Updated Super Admin password via Email OTP verification.",
        createdAt: nowIso,
      },
      ...(db.activity || []),
    ].slice(0, 120);

    await saveSupabaseState(
      { ...db, settings: nextSettings, activity: nextActivity },
      ["settings", "activity"]
    );

    return NextResponse.json({
      ok: true,
      changed: ["password"],
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to verify OTP." },
      { status: 500 }
    );
  }
}
