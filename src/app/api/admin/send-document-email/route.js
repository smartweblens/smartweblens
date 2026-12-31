import { NextResponse } from "next/server";
import { uid } from "@/lib/admin-defaults";
import { isEmailConfigured, sendDocumentEmail } from "@/lib/email-server";
import {
  fetchSupabaseState,
  getServerSession,
  isSupabaseConfigured,
  saveSupabaseState,
} from "@/lib/supabase-server";

const ALLOWED_TYPES = ["quotation", "invoice", "certificate", "offer"];
const MAX_PDF_BYTES = 4 * 1024 * 1024; // 4 MB safety limit for serverless requests

const TYPE_LABELS = {
  quotation: "Quotation",
  invoice: "Invoice",
  certificate: "Certificate",
  offer: "Offer Letter",
};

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
        error:
          "Email service not configured. Add SMTP_HOST, SMTP_PORT, SMTP_USER, and SMTP_PASS in Vercel Environment Variables.",
      },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const docType = String(body?.docType || "").trim().toLowerCase();
    const to = String(body?.to || "").trim().toLowerCase();
    const recipientName = String(body?.recipientName || "").trim();
    const refNo = String(body?.refNo || "").trim();
    const docId = String(body?.docId || "").trim();
    const message = String(body?.message || "").trim().slice(0, 1500);
    const pdfBase64 = String(body?.pdfBase64 || "").trim();
    const filename = String(body?.filename || `SmartWebLens-${docType}.pdf`).trim();

    if (!ALLOWED_TYPES.includes(docType)) {
      return NextResponse.json(
        { ok: false, error: "Invalid document type." },
        { status: 400 }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
      return NextResponse.json(
        { ok: false, error: "Please enter a valid recipient email address." },
        { status: 400 }
      );
    }

    if (!pdfBase64) {
      return NextResponse.json(
        { ok: false, error: "PDF attachment could not be generated. Please try again." },
        { status: 400 }
      );
    }

    const approxBytes = Math.ceil((pdfBase64.length * 3) / 4);
    if (approxBytes > MAX_PDF_BYTES) {
      return NextResponse.json(
        { ok: false, error: "Generated PDF is too large to email (max 4 MB)." },
        { status: 413 }
      );
    }

    // RBAC check
    const isAdmin = session.userType === "admin";
    const perms = new Set(session.permissions || []);
    const requiredPerm =
      docType === "quotation"
        ? "quotations"
        : docType === "invoice"
        ? "invoices"
        : "documents";

    if (!isAdmin && !perms.has(requiredPerm)) {
      return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
    }

    const result = await sendDocumentEmail({
      to,
      recipientName,
      docType,
      refNo,
      title: String(body?.title || "").trim(),
      amount: String(body?.amount || "").trim(),
      amountPaid: String(body?.amountPaid || "").trim(),
      balanceDue: String(body?.balanceDue || "").trim(),
      dueDate: String(body?.dueDate || "").trim(),
      validUntil: String(body?.validUntil || "").trim(),
      designation: String(body?.designation || "").trim(),
      duration: String(body?.duration || "").trim(),
      joinDate: String(body?.joinDate || "").trim(),
      issueDate: String(body?.issueDate || "").trim(),
      compensation: String(body?.compensation || "").trim(),
      paymentStatus: String(body?.paymentStatus || "").trim(),
      paymentMode: String(body?.paymentMode || "").trim(),
      transactionRef: String(body?.transactionRef || "").trim(),
      paymentDate: String(body?.paymentDate || "").trim(),
      message,
      pdfBase64,
      filename,
    });

    const db = await fetchSupabaseState();
    const nowIso = new Date().toISOString();
    const changedKeys = ["activity"];
    const nextDb = { ...db };

    if (docId && docType === "quotation" && Array.isArray(db.quotations)) {
      const idx = db.quotations.findIndex((x) => x.id === docId);
      if (idx !== -1) {
        nextDb.quotations = db.quotations.map((x, i) =>
          i === idx
            ? {
                ...x,
                sentToEmail: to,
                sentAt: nowIso,
                status: x.status === "Draft" ? "Sent" : x.status,
              }
            : x
        );
        changedKeys.push("quotations");
      }
    } else if (docId && docType === "invoice" && Array.isArray(db.invoices)) {
      const idx = db.invoices.findIndex((x) => x.id === docId);
      if (idx !== -1) {
        nextDb.invoices = db.invoices.map((x, i) =>
          i === idx ? { ...x, sentToEmail: to, sentAt: nowIso } : x
        );
        changedKeys.push("invoices");
      }
    } else if (
      docId &&
      (docType === "certificate" || docType === "offer") &&
      Array.isArray(db.documents)
    ) {
      const idx = db.documents.findIndex((x) => x.id === docId);
      if (idx !== -1) {
        nextDb.documents = db.documents.map((x, i) =>
          i === idx ? { ...x, sentToEmail: to, sentAt: nowIso } : x
        );
        changedKeys.push("documents");
      }
    }

    const label = TYPE_LABELS[docType] || "Document";
    nextDb.activity = [
      {
        id: uid("act"),
        actor: session.name || "Admin",
        type: "Email",
        message: `Emailed ${label}${refNo ? ` (${refNo})` : ""} PDF to ${to}.`,
        createdAt: nowIso,
      },
      ...(db.activity || []),
    ].slice(0, 120);

    await saveSupabaseState(nextDb, changedKeys);

    return NextResponse.json({
      ok: true,
      sentTo: to,
      sentAt: nowIso,
      filename: result.filename,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to send email. Check SMTP settings." },
      { status: 500 }
    );
  }
}
