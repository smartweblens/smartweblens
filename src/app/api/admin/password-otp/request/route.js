import crypto from "crypto";
import { NextResponse } from "next/server";
import { isEmailConfigured, sendAdminOtpEmail } from "@/lib/email-server";
import {
  fetchSupabaseState,
  getAdminOtp,
  getServerSession,
  hashPassword,
  isSupabaseConfigured,
  saveAdminOtp,
} from "@/lib/supabase-server";

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const OTP_COOLDOWN_MS = 60 * 1000; // 60 seconds resend cooldown

const isEmail = (val = "") => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(val).trim());

const maskEmail = (email = "") => {
  const [local, domain] = String(email).split("@");
  if (!local || !domain) return email;
  const shown = local.length <= 2 ? local[0] || "*" : local.slice(0, 2);
  return `${shown}${"*".repeat(Math.max(2, local.length - shown.length))}@${domain}`;
};

export async function POST() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const session = await getServerSession();
  if (!session || session.userType !== "admin") {
    return NextResponse.json(
      { ok: false, error: "Only Super Admin can request a password change OTP." },
      { status: 403 }
    );
  }

  if (!isEmailConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Email service is not configured. Add SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS in Vercel Environment Variables.",
      },
      { status: 503 }
    );
  }

  try {
    const existingOtp = await getAdminOtp();
    if (existingOtp?.requestedAt) {
      const elapsed = Date.now() - Date.parse(existingOtp.requestedAt);
      if (Number.isFinite(elapsed) && elapsed < OTP_COOLDOWN_MS) {
        const waitSec = Math.ceil((OTP_COOLDOWN_MS - elapsed) / 1000);
        return NextResponse.json(
          { ok: false, error: `Please wait ${waitSec}s before requesting another OTP.` },
          { status: 429 }
        );
      }
    }

    const db = await fetchSupabaseState();
    const targetEmail = isEmail(db.settings?.adminEmail)
      ? db.settings.adminEmail.trim().toLowerCase()
      : isEmail(db.settings?.email)
      ? db.settings.email.trim().toLowerCase()
      : String(process.env.SMTP_USER || "").replace(/^['"]+|['"]+$/g, "").trim().toLowerCase();

    if (!isEmail(targetEmail)) {
      return NextResponse.json(
        { ok: false, error: "No valid Super Admin email address found to deliver the OTP." },
        { status: 400 }
      );
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const now = Date.now();

    await saveAdminOtp({
      otpHash: hashPassword(otp),
      sentTo: targetEmail,
      requestedAt: new Date(now).toISOString(),
      expiresAt: now + OTP_TTL_MS,
      attempts: 0,
    });

    await sendAdminOtpEmail({
      to: targetEmail,
      recipientName: db.settings?.adminName || session.name || "Super Admin",
      otp,
      expiresMinutes: 10,
      action: "Super Admin Password / Login Email Change",
    });

    return NextResponse.json({
      ok: true,
      maskedEmail: maskEmail(targetEmail),
      expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
      cooldownSeconds: Math.floor(OTP_COOLDOWN_MS / 1000),
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to send OTP email." },
      { status: 500 }
    );
  }
}
