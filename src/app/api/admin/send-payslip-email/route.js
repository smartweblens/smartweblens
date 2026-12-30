import { NextResponse } from "next/server";
import { uid } from "@/lib/admin-defaults";
import { isEmailConfigured, sendPayslipsEmail } from "@/lib/email-server";
import {
  fetchSupabaseState,
  getServerSession,
  isSupabaseConfigured,
  saveSupabaseState,
} from "@/lib/supabase-server";

const MAX_ATTACHMENTS = 12;
const MAX_TOTAL_BYTES = 10 * 1024 * 1024; // 10 MB combined PDF limit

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

  const isAdmin = session.userType === "admin";
  const perms = new Set(session.permissions || []);
  if (!isAdmin && !perms.has("salary")) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  if (!isEmailConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        configured: false,
        error:
          "Email service not configured. Add SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS in Vercel Environment Variables.",
      },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const to = String(body?.to || "").trim().toLowerCase();
    const personId = String(body?.personId || "").trim();
    const recipientName = String(body?.recipientName || "").trim();
    const employeeCode = String(body?.employeeCode || "").trim();
    const role = String(body?.role || "").trim();
    const message = String(body?.message || "").trim().slice(0, 1500);
    const rawItems = Array.isArray(body?.items) ? body.items : [];

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
      return NextResponse.json(
        { ok: false, error: "Please enter a valid recipient email address." },
        { status: 400 }
      );
    }

    if (rawItems.length === 0 || rawItems.length > MAX_ATTACHMENTS) {
      return NextResponse.json(
        {
          ok: false,
          error: `Please select between 1 and ${MAX_ATTACHMENTS} monthly payslips to email.`,
        },
        { status: 400 }
      );
    }

    let totalBytes = 0;
    const cleanItems = [];
    for (const raw of rawItems) {
      const pdfBase64 = String(raw?.pdfBase64 || "").trim();
      const month = String(raw?.month || "").trim();
      if (!pdfBase64 || !month) {
        return NextResponse.json(
          { ok: false, error: "One or more payslip PDFs could not be generated." },
          { status: 400 }
        );
      }
      totalBytes += Math.ceil((pdfBase64.length * 3) / 4);
      cleanItems.push({
        month,
        monthLabel: String(raw?.monthLabel || month).trim(),
        refNo: String(raw?.refNo || "").trim(),
        grossEarnings: Number(raw?.grossEarnings) || 0,
        totalDeductions: Number(raw?.totalDeductions) || 0,
        netPay: Number(raw?.netPay) || 0,
        status: String(raw?.status || "Pending").trim(),
        filename: String(raw?.filename || `SmartWebLens-Payslip-${month}.pdf`).trim(),
        pdfBase64,
      });
    }

    if (totalBytes > MAX_TOTAL_BYTES) {
      return NextResponse.json(
        {
          ok: false,
          error: "Total PDF attachment size exceeds 10 MB. Please send fewer months at a time.",
        },
        { status: 413 }
      );
    }

    const result = await sendPayslipsEmail({
      to,
      recipientName,
      employeeCode,
      role,
      items: cleanItems,
      message,
    });

    // Record email metadata on matching salaryRecords + audit log
    const db = await fetchSupabaseState();
    const nowIso = new Date().toISOString();
    const existingRecords = Array.isArray(db.salaryRecords) ? [...db.salaryRecords] : [];

    if (personId) {
      for (const it of cleanItems) {
        const idx = existingRecords.findIndex(
          (r) => r.personId === personId && r.month === it.month
        );
        if (idx >= 0) {
          existingRecords[idx] = {
            ...existingRecords[idx],
            emailedTo: to,
            lastEmailedAt: nowIso,
          };
        } else {
          existingRecords.push({
            month: it.month,
            personId,
            bonus: 0,
            deduction: 0,
            status: it.status || "Pending",
            paidOn: "",
            emailedTo: to,
            lastEmailedAt: nowIso,
          });
        }
      }
    }

    const monthsLabel = cleanItems.map((i) => i.month).join(", ");
    const nextDb = {
      ...db,
      salaryRecords: existingRecords,
      activity: [
        {
          id: uid("act"),
          actor: session.name || "Admin",
          type: "Payroll",
          message: `Emailed ${cleanItems.length} payslip(s) (${monthsLabel}) for ${recipientName || personId} to ${to}.`,
          createdAt: nowIso,
        },
        ...(db.activity || []),
      ].slice(0, 120),
    };

    await saveSupabaseState(nextDb, ["salaryRecords", "activity"]);

    return NextResponse.json({
      ok: true,
      sentTo: to,
      sentAt: nowIso,
      count: cleanItems.length,
      months: cleanItems.map((i) => i.month),
      filenames: result.filenames,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to send payslip email. Check SMTP settings." },
      { status: 500 }
    );
  }
}
