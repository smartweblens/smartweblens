"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  CreditCard,
  Download,
  FilePlus2,
  FileText,
  Mail,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import {
  appendTrashItem,
  extractYear,
  formatDate,
  formatInvoiceNo,
  todayISO,
  uid,
  updateAdminDB,
} from "@/lib/admin-store";
import { downloadElementAsPdf, generateElementPdfBase64 } from "@/lib/pdf-export";
import SendDocumentEmailModal from "./SendDocumentEmailModal";
import ConfirmDeleteModal from "./ConfirmDeleteModal";

const A4_W = 794;
const A4_H = 1123;

const INVOICE_STATUSES = ["Unpaid", "Partial", "Paid", "Overdue"];
const INVOICE_PAYMENT_MODES = [
  "UPI",
  "Bank Transfer (NEFT)",
  "Bank Transfer (IMPS)",
  "RTGS",
  "Credit / Debit Card",
  "Cheque",
  "Cash",
  "Other",
];
const TAX_MODES = [
  { id: "none", label: "No GST (Simple Invoice)" },
  { id: "cgst_sgst", label: "CGST + SGST (9% + 9% = 18%)" },
  { id: "igst", label: "IGST (18%)" },
  { id: "custom", label: "Custom GST Rate (%)" },
];

const SERVICE_PRESETS = [
  { description: "Website Design & Development", sac: "998314", rate: 15000 },
  { description: "E-Commerce Website Setup & Payment Gateway", sac: "998314", rate: 25000 },
  { description: "Mobile App Development (Android / iOS)", sac: "998314", rate: 45000 },
  { description: "Logo Design & Brand Identity Kit", sac: "998391", rate: 5000 },
  { description: "SEO & Monthly Maintenance", sac: "998313", rate: 8000 },
  { description: "Domain, SSL & Cloud Hosting (1 Year)", sac: "998315", rate: 4500 },
];

const formatINR = (num) => {
  const n = Number(num || 0);
  return `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const addDaysISO = (baseIso, days) => {
  const d = baseIso ? new Date(`${baseIso}T00:00:00`) : new Date();
  if (Number.isNaN(d.getTime())) return todayISO();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

// Indian numbering system amount-in-words (Crore, Lakh, Thousand, Hundred)
function amountInWordsINR(amount) {
  const n = Math.max(0, Math.round(Number(amount || 0)));
  if (n === 0) return "Rupees Zero Only";

  const ones = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
    "Seventeen", "Eighteen", "Nineteen",
  ];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  const twoDigits = (x) =>
    x < 20 ? ones[x] : `${tens[Math.floor(x / 10)]}${x % 10 ? ` ${ones[x % 10]}` : ""}`;

  const threeDigits = (x) => {
    const h = Math.floor(x / 100);
    const r = x % 100;
    return `${h ? `${ones[h]} Hundred${r ? " " : ""}` : ""}${r ? twoDigits(r) : ""}`;
  };

  let rem = n;
  const crore = Math.floor(rem / 10000000);
  rem %= 10000000;
  const lakh = Math.floor(rem / 100000);
  rem %= 100000;
  const thousand = Math.floor(rem / 1000);
  rem %= 1000;

  const parts = [];
  if (crore) parts.push(`${twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (rem) parts.push(threeDigits(rem));

  return `Rupees ${parts.join(" ")} Only`;
}

const getNextInvoiceNo = (invoices = [], dateStr = todayISO()) => {
  const year = extractYear(dateStr);
  const regex = new RegExp(`^SWL/INV/${year}/(\\d+)$`, "i");
  let max = 0;
  for (const inv of invoices) {
    const m = String(inv.invoiceNo || "").match(regex);
    if (m) {
      const n = Number(m[1]);
      if (n > max) max = n;
    }
  }
  return formatInvoiceNo(dateStr, max + 1);
};

const computeInvoiceTotals = (inv) => {
  const items = Array.isArray(inv.items) ? inv.items : [];
  const subtotal = items.reduce(
    (sum, it) => sum + Number(it.qty || 0) * Number(it.rate || 0),
    0
  );
  const discRaw = Number(inv.discountValue || 0);
  const discount =
    inv.discountType === "percent"
      ? (subtotal * Math.min(100, Math.max(0, discRaw))) / 100
      : Math.max(0, discRaw);
  const taxable = Math.max(0, subtotal - discount);

  let taxRate = 0;
  if (inv.taxMode === "cgst_sgst" || inv.taxMode === "igst") taxRate = 18;
  else if (inv.taxMode === "custom") taxRate = Math.max(0, Number(inv.customTaxRate || 0));

  const taxAmount = (taxable * taxRate) / 100;
  const cgst = inv.taxMode === "cgst_sgst" ? taxAmount / 2 : 0;
  const sgst = inv.taxMode === "cgst_sgst" ? taxAmount / 2 : 0;
  const igst = inv.taxMode === "igst" || inv.taxMode === "custom" ? taxAmount : 0;

  const exactTotal = taxable + taxAmount;
  const grandTotal = Math.round(exactTotal);
  const roundOff = grandTotal - exactTotal;
  const paid = Math.max(0, Number(inv.amountPaid || 0));
  const balanceDue = Math.max(0, grandTotal - paid);

  return {
    subtotal,
    discount,
    taxable,
    taxRate,
    taxAmount,
    cgst,
    sgst,
    igst,
    roundOff,
    grandTotal,
    paid,
    balanceDue,
  };
};

const makeEmptyInvoice = (invoices = [], settings = {}, client = null, quotation = null) => {
  const issueDate = todayISO();
  if (quotation) {
    return {
      id: null,
      invoiceNo: getNextInvoiceNo(invoices, issueDate),
      issueDate,
      dueDate: addDaysISO(issueDate, 7),
      placeOfSupply: "Bihar (10)",
      companyGstin: settings?.companyGstin || settings?.gstin || "",
      clientIdRef: quotation.clientIdRef || "",
      clientName: quotation.clientName || "",
      contactPerson: quotation.contactPerson || "",
      clientPhone: quotation.clientPhone || "",
      clientEmail: quotation.clientEmail || "",
      clientAddress: quotation.clientAddress || "",
      clientGstin: "",
      projectRef: quotation.projectTitle || "",
      taxMode:
        quotation.taxMode === "gst_18"
          ? "cgst_sgst"
          : quotation.taxMode === "custom"
          ? "custom"
          : "none",
      customTaxRate: Number(quotation.customTaxRate || 18),
      discountType: quotation.discountType || "flat",
      discountValue: Number(quotation.discountValue || 0),
      amountPaid: 0,
      status: "Unpaid",
      items: (quotation.items || []).map((it) => ({
        id: uid("itm"),
        description: it.description || "",
        sac: "998314",
        qty: Number(it.qty || 1),
        rate: Number(it.rate || 0),
      })),
      bankAccountName: settings?.companyName || "SmartWebLens",
      bankName: "",
      bankAccountNo: "",
      bankIfsc: "",
      upiId: "",
      terms:
        "1. Payment is due within 7 days of the invoice date.\n2. Please mention the Invoice Number in payment reference.\n3. Post-delivery support is provided as per the agreed project scope.",
      notes: `Converted from Quotation ${quotation.quoteNo || ""}. Thank you for choosing SmartWebLens!`,
    };
  }
  const baseItems = client
    ? [
        {
          id: uid("itm"),
          description: client.projectName
            ? `${client.projectName} (${client.projectType || "IT Services"})`
            : client.projectType || "Website Design & Development",
          sac: "998314",
          qty: 1,
          rate: 15000,
        },
      ]
    : [
        {
          id: uid("itm"),
          description: "Website Design & Development",
          sac: "998314",
          qty: 1,
          rate: 15000,
        },
      ];

  return {
    id: null,
    invoiceNo: getNextInvoiceNo(invoices, issueDate),
    issueDate,
    dueDate: addDaysISO(issueDate, 7),
    placeOfSupply: "Bihar (10)",
    companyGstin: settings?.companyGstin || settings?.gstin || "",
    clientIdRef: client?.clientId && client.clientId !== "PENDING" ? client.clientId : "",
    clientName: client?.companyName || "",
    contactPerson: client?.contactName || "",
    clientPhone: client?.contactPhone || "",
    clientEmail: client?.contactEmail || "",
    clientAddress: client?.address || "",
    clientGstin: client?.gstNumber || "",
    projectRef: client?.projectName || client?.projectType || "",
    taxMode: "none",
    customTaxRate: 18,
    discountType: "flat",
    discountValue: 0,
    amountPaid: 0,
    status: "Unpaid",
    paymentMode: "",
    paymentRef: "",
    paymentDate: "",
    paymentNote: "",
    paymentHistory: [],
    items: baseItems,
    bankAccountName: settings?.companyName || "SmartWebLens",
    bankName: "",
    bankAccountNo: "",
    bankIfsc: "",
    upiId: "",
    terms:
      "1. Payment is due within 7 days of the invoice date.\n2. Please mention the Invoice Number in payment reference.\n3. Post-delivery support is provided as per the agreed project scope.",
    notes: "Thank you for choosing SmartWebLens. We appreciate your business!",
  };
};

// Renders the invoice at exact A4 portrait (794x1123) and scales cleanly for live preview
function ScaledA4Frame({ children }) {
  const outerRef = useRef(null);
  const [scale, setScale] = useState(0.62);

  useEffect(() => {
    const el = outerRef.current;
    if (!el) return;
    const raf = requestAnimationFrame(() => {
      const w = el.clientWidth;
      if (w > 0) setScale(Math.min(1, w / A4_W));
    });
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect?.width || el.clientWidth;
      if (w > 0) setScale(Math.min(1, w / A4_W));
    });
    ro.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return (
    <div
      ref={outerRef}
      className="swld-a4-scale-outer"
      style={{
        position: "relative",
        width: "100%",
        height: Math.round(A4_H * scale),
        overflow: "hidden",
        background: "#ffffff",
      }}
    >
      <div
        className="swld-a4-scale-inner"
        style={{
          width: A4_W,
          height: A4_H,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
        }}
      >
        {children}
      </div>
    </div>
  );
}

function InvoiceA4Sheet({ inv, settings }) {
  const s = settings || {};
  const t = computeInvoiceTotals(inv);
  const isGst = inv.taxMode !== "none";
  const isPaid = inv.status === "Paid" || (t.grandTotal > 0 && t.balanceDue === 0 && t.paid > 0);
  const isPartial = !isPaid && (inv.status === "Partial" || t.paid > 0);
  const docTitle = isGst
    ? isPaid
      ? "TAX INVOICE / RECEIPT"
      : "TAX INVOICE"
    : isPaid
    ? "INVOICE / RECEIPT"
    : "INVOICE";
  const effectiveGstin = inv.companyGstin || s.gstin || "";
  const upiAmount = t.balanceDue > 0 ? t.balanceDue.toFixed(2) : t.grandTotal.toFixed(2);
  const upiUri =
    inv.upiId && !isPaid && t.balanceDue > 0
      ? `upi://pay?pa=${encodeURIComponent(inv.upiId.trim())}&pn=${encodeURIComponent(
          s.companyName || "SmartWebLens"
        )}&am=${encodeURIComponent(upiAmount)}&tn=${encodeURIComponent(
          inv.invoiceNo || "Invoice"
        )}&cu=INR`
      : "";
  const paymentHistory = Array.isArray(inv.paymentHistory) ? inv.paymentHistory : [];
  const showSettlementBlock =
    isPaid ||
    isPartial ||
    Boolean(inv.paymentRef) ||
    Boolean(inv.paymentMode) ||
    paymentHistory.length > 0;

  const statusColors = {
    Paid: { bg: "#ecfdf5", text: "#047857", border: "#6ee7b7" },
    Partial: { bg: "#fffbeb", text: "#b45309", border: "#fcd34d" },
    Overdue: { bg: "#fef2f2", text: "#b91c1c", border: "#fca5a5" },
    Unpaid: { bg: "#f1f5f9", text: "#334155", border: "#cbd5e1" },
  };
  const st = statusColors[inv.status] || statusColors.Unpaid;

  return (
    <ScaledA4Frame>
      <div
        style={{
          width: A4_W,
          height: A4_H,
          background: "#ffffff",
          color: "#0f172a",
          fontFamily: "var(--font-body), Inter, Arial, sans-serif",
          boxSizing: "border-box",
          display: "flex",
          flexDirection: "column",
          position: "relative",
          overflow: "hidden",
        }}
      >
        {/* Top Accent Strip */}
        <div
          style={{
            height: 8,
            background: "linear-gradient(90deg, #075b62 0%, #009f91 65%, #2dd4bf 100%)",
          }}
        />

        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            padding: "30px 38px 26px",
            boxSizing: "border-box",
          }}
        >
          {/* Header Row */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: 20,
              paddingBottom: 18,
              borderBottom: "2px solid #075b62",
            }}
          >
            <div style={{ maxWidth: 380 }}>
              <img
                src="/swl2.PNG?v=3"
                alt={s.companyName || "SmartWebLens"}
                style={{
                  height: 54,
                  width: "auto",
                  objectFit: "contain",
                  display: "block",
                  marginBottom: 8,
                  mixBlendMode: "multiply",
                }}
              />
              <div style={{ fontSize: 11.5, color: "#475569", lineHeight: 1.55 }}>
                <div style={{ fontWeight: 700, color: "#0f172a", fontSize: 12.5 }}>
                  {s.companyName || "SmartWebLens"}
                </div>
                <div>{s.address || "Fraser Road Area, Patna, Bihar 800001, India"}</div>
                <div>
                  {s.email || "info@smartweblens.in"} · {s.phone || "+91 70701 74487"}
                </div>
                <div>{s.website || "www.smartweblens.in"}</div>
                {effectiveGstin && (
                  <div style={{ marginTop: 3, fontWeight: 700, color: "#075b62", fontFamily: "ui-monospace, monospace" }}>
                    GSTIN: {effectiveGstin}
                  </div>
                )}
              </div>
            </div>

            <div style={{ textAlign: "right", minWidth: 240 }}>
              <div
                style={{
                  fontSize: 28,
                  fontWeight: 900,
                  letterSpacing: "0.06em",
                  color: "#075b62",
                  lineHeight: 1,
                  marginBottom: 8,
                }}
              >
                {docTitle}
              </div>
              <div
                style={{
                  display: "inline-block",
                  padding: "3px 12px",
                  borderRadius: 9999,
                  fontSize: 10.5,
                  fontWeight: 800,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  background: st.bg,
                  color: st.text,
                  border: `1px solid ${st.border}`,
                  marginBottom: 10,
                }}
              >
                {inv.status}
              </div>
              <table style={{ marginLeft: "auto", fontSize: 11.5, borderCollapse: "collapse" }}>
                <tbody>
                  <tr>
                    <td style={{ color: "#64748b", padding: "2px 10px 2px 0", textAlign: "right" }}>Invoice No:</td>
                    <td style={{ fontWeight: 800, fontFamily: "ui-monospace, monospace", color: "#0f172a" }}>
                      {inv.invoiceNo}
                    </td>
                  </tr>
                  <tr>
                    <td style={{ color: "#64748b", padding: "2px 10px 2px 0", textAlign: "right" }}>Invoice Date:</td>
                    <td style={{ fontWeight: 700 }}>{formatDate(inv.issueDate)}</td>
                  </tr>
                  <tr>
                    <td style={{ color: "#64748b", padding: "2px 10px 2px 0", textAlign: "right" }}>Due Date:</td>
                    <td style={{ fontWeight: 700 }}>{formatDate(inv.dueDate)}</td>
                  </tr>
                  {inv.placeOfSupply && (
                    <tr>
                      <td style={{ color: "#64748b", padding: "2px 10px 2px 0", textAlign: "right" }}>Place of Supply:</td>
                      <td style={{ fontWeight: 600 }}>{inv.placeOfSupply}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Bill To + Project Summary Row */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1.35fr 1fr",
              gap: 18,
              margin: "18px 0",
              padding: "14px 16px",
              borderRadius: 10,
              background: "#f8fbfc",
              border: "1px solid #e2e8f0",
            }}
          >
            <div>
              <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", color: "#075b62", marginBottom: 5 }}>
                Billed To
              </div>
              <div style={{ fontSize: 14.5, fontWeight: 800, color: "#0f172a" }}>
                {inv.clientName || "Client / Company Name"}
              </div>
              <div style={{ fontSize: 11.5, color: "#475569", lineHeight: 1.55, marginTop: 2 }}>
                {inv.contactPerson && <div>Attn: {inv.contactPerson}</div>}
                {inv.clientAddress && <div>{inv.clientAddress}</div>}
                {(inv.clientPhone || inv.clientEmail) && (
                  <div>{[inv.clientPhone, inv.clientEmail].filter(Boolean).join(" · ")}</div>
                )}
                {inv.clientGstin && (
                  <div style={{ fontWeight: 700, color: "#0f172a", fontFamily: "ui-monospace, monospace", marginTop: 2 }}>
                    GSTIN: {inv.clientGstin}
                  </div>
                )}
              </div>
            </div>

            <div style={{ borderLeft: "1px solid #cbd5e1", paddingLeft: 16 }}>
              <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", color: "#075b62", marginBottom: 5 }}>
                Project Reference
              </div>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: "#0f172a", marginBottom: 4 }}>
                {inv.projectRef || "Digital Services"}
              </div>
              {inv.clientIdRef && (
                <div style={{ fontSize: 11.5, color: "#475569" }}>
                  Client ID:{" "}
                  <strong style={{ fontFamily: "ui-monospace, monospace", color: "#0f172a" }}>
                    {inv.clientIdRef}
                  </strong>
                </div>
              )}
              {isGst && (
                <div style={{ fontSize: 11, color: "#64748b", marginTop: 6 }}>
                  Reverse Charge (RCM): <strong style={{ color: "#0f172a" }}>No</strong>
                </div>
              )}
            </div>
          </div>

          {/* Line Items Table */}
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              fontSize: 11.8,
              marginBottom: 16,
            }}
          >
            <thead>
              <tr style={{ background: "#075b62", color: "#ffffff" }}>
                <th style={{ padding: "10px 10px", textAlign: "center", width: 40, fontSize: 10.5, letterSpacing: "0.05em" }}>#</th>
                <th style={{ padding: "10px 12px", textAlign: "left", fontSize: 10.5, letterSpacing: "0.05em" }}>DESCRIPTION OF SERVICES</th>
                <th style={{ padding: "10px 10px", textAlign: "center", width: 84, fontSize: 10.5, letterSpacing: "0.05em" }}>SAC</th>
                <th style={{ padding: "10px 10px", textAlign: "center", width: 58, fontSize: 10.5, letterSpacing: "0.05em" }}>QTY</th>
                <th style={{ padding: "10px 12px", textAlign: "right", width: 110, fontSize: 10.5, letterSpacing: "0.05em" }}>RATE (₹)</th>
                <th style={{ padding: "10px 12px", textAlign: "right", width: 120, fontSize: 10.5, letterSpacing: "0.05em" }}>AMOUNT (₹)</th>
              </tr>
            </thead>
            <tbody>
              {(inv.items || []).map((it, idx) => {
                const lineTotal = Number(it.qty || 0) * Number(it.rate || 0);
                return (
                  <tr
                    key={it.id || idx}
                    style={{
                      background: idx % 2 === 1 ? "#f8fafc" : "#ffffff",
                      borderBottom: "1px solid #e2e8f0",
                    }}
                  >
                    <td style={{ padding: "10px 10px", textAlign: "center", color: "#64748b", fontWeight: 600 }}>
                      {idx + 1}
                    </td>
                    <td style={{ padding: "10px 12px", color: "#0f172a", fontWeight: 600, whiteSpace: "pre-wrap" }}>
                      {it.description || "Service Item"}
                    </td>
                    <td style={{ padding: "10px 10px", textAlign: "center", fontFamily: "ui-monospace, monospace", color: "#475569", fontSize: 11 }}>
                      {it.sac || "998314"}
                    </td>
                    <td style={{ padding: "10px 10px", textAlign: "center", color: "#334155" }}>
                      {Number(it.qty || 0)}
                    </td>
                    <td style={{ padding: "10px 12px", textAlign: "right", color: "#334155" }}>
                      {Number(it.rate || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td style={{ padding: "10px 12px", textAlign: "right", fontWeight: 700, color: "#0f172a" }}>
                      {lineTotal.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {/* Totals + Amount in Words */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1.15fr 1fr",
              gap: 20,
              alignItems: "start",
              marginBottom: 18,
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div
                style={{
                  padding: "12px 14px",
                  borderRadius: 10,
                  background: "#f0f9f8",
                  border: "1px solid #cceae6",
                }}
              >
                <div style={{ fontSize: 9.8, fontWeight: 800, letterSpacing: "0.09em", textTransform: "uppercase", color: "#075b62", marginBottom: 4 }}>
                  Total Amount in Words
                </div>
                <div style={{ fontSize: 12, fontWeight: 700, color: "#0f172a", lineHeight: 1.45 }}>
                  {amountInWordsINR(t.grandTotal)}
                </div>
              </div>

              {isPaid && (
                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    alignItems: "center",
                    paddingRight: 18,
                    paddingTop: 2,
                    minHeight: 112,
                  }}
                >
                  <img
                    src="/paid-stamp.png?v=1"
                    alt="PAID - Thank You"
                    style={{
                      width: 176,
                      height: "auto",
                      objectFit: "contain",
                      display: "block",
                      transform: "rotate(-11deg)",
                      opacity: 0.92,
                      pointerEvents: "none",
                      userSelect: "none",
                    }}
                  />
                </div>
              )}
            </div>

            <div style={{ fontSize: 11.8 }}>
              <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 6px", color: "#475569" }}>
                <span>Subtotal</span>
                <span style={{ fontWeight: 600, color: "#0f172a" }}>{formatINR(t.subtotal)}</span>
              </div>
              {t.discount > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 6px", color: "#059669" }}>
                  <span>Discount{inv.discountType === "percent" ? ` (${inv.discountValue}%)` : ""}</span>
                  <span style={{ fontWeight: 600 }}>- {formatINR(t.discount)}</span>
                </div>
              )}
              {isGst && (
                <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 6px", borderTop: "1px solid #e2e8f0", marginTop: 2, color: "#475569" }}>
                  <span>Taxable Value</span>
                  <span style={{ fontWeight: 600, color: "#0f172a" }}>{formatINR(t.taxable)}</span>
                </div>
              )}
              {inv.taxMode === "cgst_sgst" && (
                <>
                  <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 6px", color: "#475569" }}>
                    <span>CGST @ 9%</span>
                    <span>{formatINR(t.cgst)}</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 6px", color: "#475569" }}>
                    <span>SGST @ 9%</span>
                    <span>{formatINR(t.sgst)}</span>
                  </div>
                </>
              )}
              {(inv.taxMode === "igst" || inv.taxMode === "custom") && t.taxRate > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 6px", color: "#475569" }}>
                  <span>{inv.taxMode === "igst" ? "IGST @ 18%" : `GST @ ${t.taxRate}%`}</span>
                  <span>{formatINR(t.igst)}</span>
                </div>
              )}
              {Math.abs(t.roundOff) > 0.001 && (
                <div style={{ display: "flex", justifyContent: "space-between", padding: "3px 6px", color: "#64748b", fontSize: 11 }}>
                  <span>Round Off</span>
                  <span>{t.roundOff >= 0 ? "+" : ""}{t.roundOff.toFixed(2)}</span>
                </div>
              )}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "9px 12px",
                  marginTop: 6,
                  borderRadius: 8,
                  background: "#075b62",
                  color: "#ffffff",
                  fontSize: 14,
                  fontWeight: 800,
                }}
              >
                <span>Grand Total</span>
                <span>{formatINR(t.grandTotal)}</span>
              </div>
              {t.paid > 0 && (
                <>
                  <div style={{ display: "flex", justifyContent: "space-between", padding: "5px 6px 2px", color: "#059669", fontWeight: 700, fontSize: 11.5 }}>
                    <span>Amount Paid / Received</span>
                    <span>- {formatINR(t.paid)}</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", padding: "4px 6px", borderTop: "1px dashed #cbd5e1", color: t.balanceDue > 0 ? "#b91c1c" : "#047857", fontWeight: 800, fontSize: 12.5 }}>
                    <span>Balance Due</span>
                    <span>{formatINR(t.balanceDue)}</span>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Payment & Settlement Record + Stamp (Best Practice for Paid / Partial Invoices) */}
          {showSettlementBlock && (
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 18,
                padding: "12px 16px",
                borderRadius: 10,
                border: `1.5px solid ${isPaid ? "#6ee7b7" : "#fcd34d"}`,
                background: isPaid ? "#f0fdf4" : "#fffbeb",
                marginBottom: 14,
              }}
            >
              <div style={{ flex: 1, fontSize: 11, color: "#1e293b", lineHeight: 1.55 }}>
                <div
                  style={{
                    fontSize: 9.8,
                    fontWeight: 800,
                    letterSpacing: "0.09em",
                    textTransform: "uppercase",
                    color: isPaid ? "#047857" : "#b45309",
                    marginBottom: 5,
                  }}
                >
                  Payment &amp; Settlement Record
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "3px 18px" }}>
                  <div>
                    <span style={{ color: "#64748b" }}>Status: </span>
                    <strong style={{ color: isPaid ? "#047857" : "#b45309" }}>
                      {isPaid ? "FULLY PAID" : "PARTIAL PAYMENT"}
                    </strong>
                  </div>
                  <div>
                    <span style={{ color: "#64748b" }}>Payment Mode: </span>
                    <strong>{inv.paymentMode || "—"}</strong>
                  </div>
                  <div>
                    <span style={{ color: "#64748b" }}>Ref / UTR / Txn ID: </span>
                    <strong style={{ fontFamily: "ui-monospace, monospace" }}>
                      {inv.paymentRef || "—"}
                    </strong>
                  </div>
                  <div>
                    <span style={{ color: "#64748b" }}>Payment Date: </span>
                    <strong>{inv.paymentDate ? formatDate(inv.paymentDate) : "—"}</strong>
                  </div>
                  <div>
                    <span style={{ color: "#64748b" }}>Amount Received: </span>
                    <strong style={{ color: "#047857" }}>{formatINR(t.paid)}</strong>
                  </div>
                  <div>
                    <span style={{ color: "#64748b" }}>Balance Due: </span>
                    <strong style={{ color: t.balanceDue > 0 ? "#b91c1c" : "#047857" }}>
                      {formatINR(t.balanceDue)}
                    </strong>
                  </div>
                </div>
                {inv.paymentNote && (
                  <div style={{ marginTop: 4, fontSize: 10.5, color: "#475569" }}>
                    <strong>Note:</strong> {inv.paymentNote}
                  </div>
                )}
                {paymentHistory.length > 1 && (
                  <div style={{ marginTop: 7, paddingTop: 6, borderTop: "1px dashed #cbd5e1" }}>
                    <div style={{ fontSize: 9.5, fontWeight: 800, textTransform: "uppercase", color: "#475569", marginBottom: 3 }}>
                      Payment Installments ({paymentHistory.length})
                    </div>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 9.8 }}>
                      <tbody>
                        {paymentHistory.map((ph, idx) => (
                          <tr key={ph.id || idx}>
                            <td style={{ padding: "2px 4px 2px 0", color: "#334155" }}>{ph.date ? formatDate(ph.date) : "—"}</td>
                            <td style={{ padding: "2px 4px", fontWeight: 600 }}>{ph.mode || "—"}</td>
                            <td style={{ padding: "2px 4px", fontFamily: "ui-monospace, monospace", color: "#475569" }}>{ph.referenceId || "—"}</td>
                            <td style={{ padding: "2px 0 2px 4px", textAlign: "right", fontWeight: 700, color: "#047857" }}>{formatINR(ph.amount)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Keep amber PARTIAL stamp inside settlement box; full PAID uses the official red rubber stamp beside Grand Total */}
              {!isPaid && (
                <div
                  style={{
                    transform: "rotate(-9deg)",
                    border: "3px double #d97706",
                    borderRadius: 8,
                    padding: "7px 14px",
                    textAlign: "center",
                    color: "#d97706",
                    background: "rgba(255,255,255,0.65)",
                    flexShrink: 0,
                    minWidth: 102,
                  }}
                >
                  <div style={{ fontSize: 18, fontWeight: 900, letterSpacing: "0.14em", lineHeight: 1.05 }}>
                    PARTIAL
                  </div>
                  {inv.paymentDate && (
                    <div style={{ fontSize: 8.6, fontWeight: 700, marginTop: 2, letterSpacing: "0.04em" }}>
                      {formatDate(inv.paymentDate)}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Push payment + signature cleanly toward bottom of A4 */}
          <div style={{ marginTop: "auto" }}>
            {/* Bank Details + UPI QR (hide QR when fully Paid) */}
            {(!isPaid || inv.bankAccountNo || inv.bankName) && (inv.bankAccountNo || inv.bankName || upiUri) && (
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 16,
                  padding: "13px 16px",
                  borderRadius: 10,
                  border: "1px solid #cbd5e1",
                  background: "#f8fafc",
                  marginBottom: 16,
                }}
              >
                <div style={{ fontSize: 11.2, color: "#334155", lineHeight: 1.6 }}>
                  <div style={{ fontSize: 10, fontWeight: 800, letterSpacing: "0.09em", textTransform: "uppercase", color: "#075b62", marginBottom: 4 }}>
                    {isPaid ? "Settlement Bank Account" : "Payment / Bank Details"}
                  </div>
                  {inv.bankAccountName && (
                    <div>Account Name: <strong style={{ color: "#0f172a" }}>{inv.bankAccountName}</strong></div>
                  )}
                  {inv.bankName && (
                    <div>Bank: <strong style={{ color: "#0f172a" }}>{inv.bankName}</strong></div>
                  )}
                  {inv.bankAccountNo && (
                    <div>
                      A/C No: <strong style={{ fontFamily: "ui-monospace, monospace", color: "#0f172a" }}>{inv.bankAccountNo}</strong>
                      {inv.bankIfsc ? (
                        <>
                          {" "}· IFSC: <strong style={{ fontFamily: "ui-monospace, monospace", color: "#0f172a" }}>{inv.bankIfsc}</strong>
                        </>
                      ) : null}
                    </div>
                  )}
                  {inv.upiId && (
                    <div>
                      UPI ID: <strong style={{ fontFamily: "ui-monospace, monospace", color: "#075b62" }}>{inv.upiId}</strong>
                    </div>
                  )}
                </div>

                {upiUri && (
                  <div style={{ textAlign: "center", flexShrink: 0 }}>
                    <div
                      style={{
                        display: "inline-flex",
                        padding: 6,
                        background: "#ffffff",
                        border: "1px solid #cbd5e1",
                        borderRadius: 8,
                      }}
                    >
                      <QRCodeSVG value={upiUri} size={76} level="M" includeMargin={false} />
                    </div>
                    <div style={{ fontSize: 9.5, fontWeight: 700, color: "#475569", marginTop: 3 }}>
                      Scan to Pay {formatINR(upiAmount)}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Terms + Signatory */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-end",
                gap: 24,
                paddingTop: 14,
                borderTop: "1px solid #e2e8f0",
              }}
            >
              <div style={{ flex: 1, fontSize: 10.5, color: "#64748b", lineHeight: 1.55 }}>
                {inv.terms && (
                  <>
                    <div style={{ fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.08em", color: "#075b62", marginBottom: 3 }}>
                      Terms &amp; Conditions
                    </div>
                    <div style={{ whiteSpace: "pre-wrap" }}>{inv.terms}</div>
                  </>
                )}
                {inv.notes && (
                  <div style={{ marginTop: 6, fontStyle: "italic", color: "#475569" }}>
                    {inv.notes}
                  </div>
                )}
              </div>

              <div style={{ width: 210, textAlign: "center", flexShrink: 0 }}>
                <div style={{ fontSize: 10, color: "#64748b", marginBottom: 4 }}>
                  For <strong>{s.companyName || "SmartWebLens"}</strong>
                </div>
                <div
                  style={{
                    height: 50,
                    display: "flex",
                    alignItems: "flex-end",
                    justifyContent: "center",
                    marginBottom: 4,
                  }}
                >
                  {s.signatorySignature ? (
                    <img
                      src={s.signatorySignature}
                      alt={s.signatoryName || "Authorized Signatory"}
                      style={{
                        maxHeight: 48,
                        maxWidth: 165,
                        objectFit: "contain",
                        display: "block",
                        mixBlendMode: "multiply",
                      }}
                    />
                  ) : (
                    <div style={{ fontFamily: "Georgia, serif", fontStyle: "italic", fontSize: 19, color: "#0b245b", fontWeight: 700 }}>
                      {s.signatoryName || s.companyName || "SmartWebLens"}
                    </div>
                  )}
                </div>
                <div style={{ borderTop: "1.5px solid #475569", paddingTop: 5 }}>
                  <div style={{ fontSize: 11.5, fontWeight: 800, color: "#0f172a" }}>
                    {s.signatoryName || "DIRECTOR"}
                  </div>
                  <div style={{ fontSize: 10, color: "#64748b" }}>
                    Authorized Signatory
                  </div>
                </div>
              </div>
            </div>

            <div
              style={{
                marginTop: 14,
                textAlign: "center",
                fontSize: 9.8,
                color: "#94a3b8",
                letterSpacing: "0.02em",
              }}
            >
              This is a computer-generated invoice and does not require a physical stamp. · {s.website || "www.smartweblens.in"}
            </div>
          </div>
        </div>
      </div>
    </ScaledA4Frame>
  );
}

export default function InvoiceTab({ db, session, notify, initialClient = null, initialQuotation = null }) {
  const invoices = useMemo(() => db.invoices || [], [db.invoices]);
  const clients = useMemo(() => db.clients || [], [db.clients]);

  const [form, setForm] = useState(() =>
    makeEmptyInvoice(invoices, db.settings, initialClient, initialQuotation)
  );
  const [downloading, setDownloading] = useState(false);
  const [emailTarget, setEmailTarget] = useState(null);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [invoiceToDelete, setInvoiceToDelete] = useState(null);
  const [payModalInvoice, setPayModalInvoice] = useState(null);
  const [payForm, setPayForm] = useState({
    amount: "",
    mode: "UPI",
    customMode: "",
    referenceId: "",
    date: todayISO(),
    note: "",
    sendEmailAfter: true,
    clientEmail: "",
  });
  const [payError, setPayError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const previewRef = useRef(null);

  const totals = useMemo(() => computeInvoiceTotals(form), [form]);

  const summary = useMemo(() => {
    let totalInvoiced = 0;
    let totalCollected = 0;
    for (const inv of invoices) {
      const t = computeInvoiceTotals(inv);
      totalInvoiced += t.grandTotal;
      totalCollected += inv.status === "Paid" ? t.grandTotal : Math.min(t.grandTotal, t.paid);
    }
    return {
      count: invoices.length,
      totalInvoiced,
      totalCollected,
      pendingDue: Math.max(0, totalInvoiced - totalCollected),
    };
  }, [invoices]);

  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter !== "All" && inv.status !== statusFilter) return false;
      if (!q) return true;
      return [inv.invoiceNo, inv.clientName, inv.contactPerson, inv.projectRef, inv.clientIdRef]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [invoices, search, statusFilter]);

  const applyClient = (clientId) => {
    const found = clients.find((c) => c.id === clientId);
    if (!found) return;
    setForm((prev) => ({
      ...prev,
      clientIdRef: found.clientId && found.clientId !== "PENDING" ? found.clientId : "",
      clientName: found.companyName || "",
      contactPerson: found.contactName || "",
      clientPhone: found.contactPhone || "",
      clientEmail: found.contactEmail || "",
      clientAddress: found.address || "",
      clientGstin: found.gstNumber || "",
      projectRef: found.projectName || found.projectType || "",
      items: prev.id
        ? prev.items
        : [
            {
              id: uid("itm"),
              description: found.projectName
                ? `${found.projectName} (${found.projectType || "IT Services"})`
                : found.projectType || "Website Design & Development",
              sac: "998314",
              qty: 1,
              rate: prev.items?.[0]?.rate || 15000,
            },
          ],
    }));
    if (found.status === "Blacklisted") {
      notify(
        `Warning: ${found.companyName} is BLACKLISTED${found.blacklistReason ? ` (${found.blacklistReason})` : ""}`
      );
    } else {
      notify(`Loaded client: ${found.companyName}`);
    }
  };

  const updateItem = (idx, patch) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((it, i) => (i === idx ? { ...it, ...patch } : it)),
    }));
  };

  const addItem = (preset = null) => {
    setForm((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        preset
          ? { id: uid("itm"), description: preset.description, sac: preset.sac, qty: 1, rate: preset.rate }
          : { id: uid("itm"), description: "", sac: "998314", qty: 1, rate: 0 },
      ],
    }));
  };

  const removeItem = (idx) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.length > 1 ? prev.items.filter((_, i) => i !== idx) : prev.items,
    }));
  };

  const handleSave = () => {
    if (!form.clientName.trim()) {
      notify("Please enter a Client / Company Name first");
      return;
    }
    const isEdit = Boolean(form.id);
    const t = computeInvoiceTotals(form);
    const autoStatus =
      t.paid >= t.grandTotal && t.grandTotal > 0
        ? "Paid"
        : t.paid > 0 && form.status === "Unpaid"
        ? "Partial"
        : form.status;

    const record = {
      ...form,
      id: form.id || uid("inv"),
      invoiceNo: form.invoiceNo.trim().toUpperCase() || getNextInvoiceNo(invoices, form.issueDate),
      status: autoStatus,
      grandTotal: t.grandTotal,
      updatedAt: new Date().toISOString(),
      createdAt: form.createdAt || new Date().toISOString(),
    };

    updateAdminDB(
      (prev) => ({
        ...prev,
        invoices: isEdit
          ? (prev.invoices || []).map((x) => (x.id === record.id ? record : x))
          : [record, ...(prev.invoices || [])],
      }),
      {
        actor: session?.name,
        type: "Invoice",
        message: `${isEdit ? "Updated" : "Generated"} invoice ${record.invoiceNo} for ${record.clientName} (${formatINR(record.grandTotal)}).`,
      }
    );
    setForm(record);
    notify(isEdit ? `Updated ${record.invoiceNo}` : `Saved invoice ${record.invoiceNo}`);
  };

  const handleDownloadPdf = async () => {
    if (!previewRef.current) return;
    setDownloading(true);
    try {
      const saved = await downloadElementAsPdf(previewRef.current, {
        filename: `SmartWebLens-Invoice-${form.invoiceNo || "Draft"}.pdf`,
        orientation: "portrait",
        marginMm: 0,
        captureWidth: A4_W,
        captureHeight: A4_H,
      });
      notify(`Downloaded ${saved}`);
    } catch (err) {
      notify(err?.message || "Failed to generate PDF");
    } finally {
      setDownloading(false);
    }
  };

  const openEmailModal = (target) => {
    if (target.id && target.id !== form.id) {
      setForm(target);
    }
    setEmailTarget(target);
  };

  const handleSendEmail = async ({ to, recipientName, message }) => {
    if (!previewRef.current || !emailTarget) return;
    setSendingEmail(true);
    try {
      const active = emailTarget;
      const t = computeInvoiceTotals(active);
      const invoiceNo = active.invoiceNo || "Draft";
      const { base64, filename } = await generateElementPdfBase64(previewRef.current, {
        filename: `SmartWebLens-Invoice-${invoiceNo}.pdf`,
        orientation: "portrait",
        marginMm: 0,
        captureWidth: A4_W,
        captureHeight: A4_H,
      });

      const res = await fetch("/api/admin/send-document-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          docType: "invoice",
          docId: active.id || "",
          to,
          recipientName,
          refNo: invoiceNo,
          title: active.projectRef || "",
          amount: formatINR(t.grandTotal),
          amountPaid: formatINR(active.status === "Paid" ? t.grandTotal : t.paid),
          balanceDue: active.status === "Paid" ? formatINR(0) : formatINR(t.balanceDue),
          dueDate: active.dueDate ? formatDate(active.dueDate) : "",
          paymentStatus: active.status || "Unpaid",
          paymentMode: active.paymentMode || "",
          transactionRef: active.paymentRef || "",
          paymentDate: active.paymentDate ? formatDate(active.paymentDate) : "",
          message,
          pdfBase64: base64,
          filename,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || "Failed to send invoice email.");
      }

      if (active.id) {
        const sentAt = data.sentAt || new Date().toISOString();
        updateAdminDB((prev) => ({
          ...prev,
          invoices: (prev.invoices || []).map((x) =>
            x.id === active.id ? { ...x, sentToEmail: to, sentAt } : x
          ),
        }));
        if (form.id === active.id) {
          setForm((prev) => ({ ...prev, sentToEmail: to, sentAt }));
        }
      }

      setEmailTarget(null);
      notify(`${active.status === "Paid" ? "Paid Invoice" : "Invoice"} emailed to ${to}`);
    } catch (err) {
      notify(err?.message || "Failed to send invoice email.");
    } finally {
      setSendingEmail(false);
    }
  };

  const openPaymentModal = (inv) => {
    const t = computeInvoiceTotals(inv);
    const remaining = t.balanceDue > 0 ? t.balanceDue : t.grandTotal;
    setPayModalInvoice(inv);
    setPayError("");
    setPayForm({
      amount: String(remaining),
      mode: inv.paymentMode && INVOICE_PAYMENT_MODES.includes(inv.paymentMode) ? inv.paymentMode : "UPI",
      customMode: inv.paymentMode && !INVOICE_PAYMENT_MODES.includes(inv.paymentMode) ? inv.paymentMode : "",
      referenceId: "",
      date: todayISO(),
      note: "",
      sendEmailAfter: Boolean(inv.clientEmail),
      clientEmail: inv.clientEmail || "",
    });
  };

  const handleConfirmPayment = async (e) => {
    e.preventDefault();
    if (!payModalInvoice) return;
    setPayError("");

    const inv = payModalInvoice;
    const t = computeInvoiceTotals(inv);
    const receivedNow = Math.max(0, Number(payForm.amount) || 0);
    if (!(receivedNow > 0)) {
      setPayError("Please enter a valid payment amount greater than 0.");
      return;
    }

    const finalMode =
      payForm.mode === "Other"
        ? String(payForm.customMode || "").trim()
        : payForm.mode;
    if (!finalMode) {
      setPayError("Please enter the custom payment mode name.");
      return;
    }

    const refClean = String(payForm.referenceId || "").trim();
    if (payForm.mode !== "Cash" && !refClean) {
      setPayError("Please enter the Transaction ID / UTR / Cheque / Reference number.");
      return;
    }

    const prevPaid = Math.max(0, Number(inv.amountPaid || 0));
    const newTotalPaid = Math.min(t.grandTotal, prevPaid + receivedNow);
    const newBalanceDue = Math.max(0, t.grandTotal - newTotalPaid);
    const nextStatus = newBalanceDue === 0 ? "Paid" : "Partial";
    const nowIso = new Date().toISOString();

    const paymentEntry = {
      id: uid("pay"),
      date: payForm.date || todayISO(),
      amount: receivedNow,
      mode: finalMode,
      referenceId: refClean,
      note: String(payForm.note || "").trim(),
      recordedBy: session?.name || "Admin",
      recordedAt: nowIso,
    };

    const nextHistory = [...(Array.isArray(inv.paymentHistory) ? inv.paymentHistory : []), paymentEntry];
    const updatedInvoice = {
      ...inv,
      id: inv.id || uid("inv"),
      clientEmail: String(payForm.clientEmail || inv.clientEmail || "").trim(),
      status: nextStatus,
      amountPaid: newTotalPaid,
      paymentMode: finalMode,
      paymentRef: refClean,
      paymentDate: paymentEntry.date,
      paymentNote: paymentEntry.note || inv.paymentNote || "",
      paymentHistory: nextHistory,
      updatedAt: nowIso,
    };

    const exists = Boolean(inv.id) && invoices.some((x) => x.id === inv.id);
    updateAdminDB(
      (prev) => {
        const list = prev.invoices || [];
        return {
          ...prev,
          invoices: exists
            ? list.map((x) => (x.id === inv.id ? updatedInvoice : x))
            : [updatedInvoice, ...list],
        };
      },
      {
        actor: session?.name,
        type: "Invoice",
        message: `Recorded ${formatINR(receivedNow)} (${finalMode}${refClean ? `, Ref: ${refClean}` : ""}) for ${updatedInvoice.invoiceNo} — Status: ${nextStatus}${newBalanceDue > 0 ? `, Due: ${formatINR(newBalanceDue)}` : ""}.`,
      }
    );

    setForm(updatedInvoice);
    setPayModalInvoice(null);
    notify(
      nextStatus === "Paid"
        ? `${updatedInvoice.invoiceNo} marked Paid (${finalMode})`
        : `Partial payment saved for ${updatedInvoice.invoiceNo} · Due: ${formatINR(newBalanceDue)}`
    );

    if (payForm.sendEmailAfter) {
      setTimeout(() => {
        setEmailTarget(updatedInvoice);
      }, 220);
    }
  };

  const deleteInvoice = (inv) => {
    setInvoiceToDelete(inv);
  };

  const confirmDeleteInvoice = () => {
    const inv = invoiceToDelete;
    if (!inv) return;
    const t = computeInvoiceTotals(inv);
    updateAdminDB(
      (prev) => ({
        ...prev,
        invoices: (prev.invoices || []).filter((x) => x.id !== inv.id),
        trash: appendTrashItem(prev, {
          entity: "invoices",
          label: `${inv.invoiceNo || "Invoice"} — ${inv.clientName || "Client"}`,
          sublabel: [inv.projectRef, formatINR(t.grandTotal), inv.status]
            .filter(Boolean)
            .join(" · "),
          record: inv,
          deletedBy: session?.name || "Admin",
        }),
      }),
      {
        actor: session?.name,
        type: "Invoice",
        message: `Moved invoice ${inv.invoiceNo} (${inv.clientName}) to Trash.`,
      }
    );
    if (form.id === inv.id) {
      setForm(makeEmptyInvoice(invoices.filter((x) => x.id !== inv.id), db.settings));
    }
    setInvoiceToDelete(null);
    notify(`Moved ${inv.invoiceNo} to Trash (restore anytime in 30 days)`);
  };

  const statusBadge = (s) => {
    if (s === "Paid") return "swld-badge-success";
    if (s === "Partial") return "swld-badge-warn";
    if (s === "Overdue") return "swld-badge-danger";
    return "swld-badge-neutral";
  };

  return (
    <div>
      {/* KPI Strip */}
      <div className="swld-kpi-grid" style={{ marginBottom: 16 }}>
        <div className="swld-kpi">
          <div>
            <div className="swld-kpi-label">Total Invoices</div>
            <div className="swld-kpi-value">{summary.count}</div>
          </div>
          <div className="swld-kpi-icon"><FileText size={20} /></div>
        </div>
        <div className="swld-kpi">
          <div>
            <div className="swld-kpi-label">Total Billed</div>
            <div className="swld-kpi-value" style={{ fontSize: 21 }}>{formatINR(summary.totalInvoiced)}</div>
          </div>
          <div className="swld-kpi-icon"><FilePlus2 size={20} /></div>
        </div>
        <div className="swld-kpi">
          <div>
            <div className="swld-kpi-label">Collected</div>
            <div className="swld-kpi-value" style={{ fontSize: 21, color: "var(--d-success)" }}>
              {formatINR(summary.totalCollected)}
            </div>
          </div>
          <div className="swld-kpi-icon" style={{ background: "var(--d-success-soft)", color: "var(--d-success)" }}>
            <CheckCircle2 size={20} />
          </div>
        </div>
        <div className="swld-kpi">
          <div>
            <div className="swld-kpi-label">Pending Due</div>
            <div className="swld-kpi-value" style={{ fontSize: 21, color: "var(--d-warn)" }}>
              {formatINR(summary.pendingDue)}
            </div>
          </div>
          <div className="swld-kpi-icon" style={{ background: "var(--d-warn-soft)", color: "var(--d-warn)" }}>
            <Download size={20} />
          </div>
        </div>
      </div>

      {/* Form + Live A4 Preview */}
      <div className="swld-grid-split" style={{ marginBottom: 20 }}>
        {/* Left: Invoice Builder Form */}
        <div className="swld-card">
          <div className="swld-card-head">
            <div>
              <div className="swld-card-title">A4 Invoice Generator</div>
              <div className="swld-card-sub">
                GST-ready Indian agency format with UPI QR &amp; direct PDF download.
              </div>
            </div>
            <button
              type="button"
              className="swld-btn swld-btn-ghost swld-btn-sm"
              onClick={() => setForm(makeEmptyInvoice(invoices, db.settings))}
            >
              <Plus size={13} /> New Blank
            </button>
          </div>

          <div className="swld-form-grid" style={{ marginBottom: 14 }}>
            <div className="swld-field swld-col-span-2">
              <label className="swld-label">Auto-Fill from Saved Client</label>
              <select className="swld-select" defaultValue="" onChange={(e) => applyClient(e.target.value)}>
                <option value="">Select a client from Archive...</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.clientId} — {c.companyName}
                  </option>
                ))}
              </select>
            </div>

            <div className="swld-field">
              <label className="swld-label">Invoice Number</label>
              <div style={{ display: "flex", gap: 6 }}>
                <input
                  className="swld-input"
                  style={{ fontFamily: "ui-monospace, monospace" }}
                  value={form.invoiceNo}
                  onChange={(e) => setForm({ ...form, invoiceNo: e.target.value })}
                />
                <button
                  type="button"
                  className="swld-btn swld-btn-ghost swld-btn-sm"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      invoiceNo: getNextInvoiceNo(invoices, prev.issueDate),
                    }))
                  }
                  title="Generate next number"
                >
                  <RefreshCw size={14} />
                </button>
              </div>
            </div>
            <div className="swld-field">
              <label className="swld-label">Payment Status</label>
              <select
                className="swld-select"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                {INVOICE_STATUSES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>

            <div className="swld-field">
              <label className="swld-label">Invoice Date</label>
              <input
                className="swld-input"
                type="date"
                value={form.issueDate}
                onChange={(e) => setForm({ ...form, issueDate: e.target.value })}
              />
            </div>
            <div className="swld-field">
              <label className="swld-label">Due Date</label>
              <input
                className="swld-input"
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
              />
            </div>

            <div className="swld-field">
              <label className="swld-label">Client / Company Name *</label>
              <input
                className="swld-input"
                placeholder="e.g. Acme Retail Pvt Ltd"
                value={form.clientName}
                onChange={(e) => setForm({ ...form, clientName: e.target.value })}
              />
            </div>
            <div className="swld-field">
              <label className="swld-label">Project Name / Reference</label>
              <input
                className="swld-input"
                placeholder="e.g. E-commerce Website"
                value={form.projectRef}
                onChange={(e) => setForm({ ...form, projectRef: e.target.value })}
              />
            </div>

            <div className="swld-field">
              <label className="swld-label">Contact Person</label>
              <input
                className="swld-input"
                value={form.contactPerson}
                onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
              />
            </div>
            <div className="swld-field">
              <label className="swld-label">Client Phone</label>
              <input
                className="swld-input"
                value={form.clientPhone}
                onChange={(e) => setForm({ ...form, clientPhone: e.target.value })}
              />
            </div>
            <div className="swld-field">
              <label className="swld-label">Client Email</label>
              <input
                className="swld-input"
                value={form.clientEmail}
                onChange={(e) => setForm({ ...form, clientEmail: e.target.value })}
              />
            </div>
            <div className="swld-field">
              <label className="swld-label">Client GSTIN (Optional)</label>
              <input
                className="swld-input"
                style={{ textTransform: "uppercase" }}
                placeholder="10AAAAA0000A1Z5"
                value={form.clientGstin}
                onChange={(e) => setForm({ ...form, clientGstin: e.target.value })}
              />
            </div>
            <div className="swld-field swld-col-span-2">
              <label className="swld-label">Client Billing Address</label>
              <input
                className="swld-input"
                placeholder="Full address with city, state, pincode"
                value={form.clientAddress}
                onChange={(e) => setForm({ ...form, clientAddress: e.target.value })}
              />
            </div>
          </div>

          {/* Line Items */}
          <div style={{ borderTop: "1px solid var(--d-border)", paddingTop: 14, marginBottom: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8, flexWrap: "wrap", gap: 6 }}>
              <label className="swld-label" style={{ margin: 0 }}>Work / Service Line Items</label>
              <button type="button" className="swld-btn swld-btn-ghost swld-btn-sm" onClick={() => addItem()}>
                <Plus size={13} /> Add Item
              </button>
            </div>

            <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginBottom: 10 }}>
              {SERVICE_PRESETS.map((p) => (
                <button
                  key={p.description}
                  type="button"
                  onClick={() => addItem(p)}
                  className="swld-badge swld-badge-neutral"
                  style={{ cursor: "pointer", border: "1px solid var(--d-border)" }}
                >
                  + {p.description.split(" ").slice(0, 2).join(" ")}
                </button>
              ))}
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {(form.items || []).map((it, idx) => (
                <div
                  key={it.id || idx}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "minmax(0, 1.8fr) 74px 58px 94px 32px",
                    gap: 6,
                    alignItems: "center",
                  }}
                >
                  <input
                    className="swld-input"
                    style={{ padding: "8px 10px", fontSize: 12.5 }}
                    placeholder="Service description"
                    value={it.description}
                    onChange={(e) => updateItem(idx, { description: e.target.value })}
                  />
                  <input
                    className="swld-input"
                    style={{ padding: "8px 8px", fontSize: 12, fontFamily: "ui-monospace, monospace" }}
                    placeholder="SAC"
                    value={it.sac}
                    onChange={(e) => updateItem(idx, { sac: e.target.value })}
                  />
                  <input
                    className="swld-input"
                    type="number"
                    min="0"
                    style={{ padding: "8px 8px", fontSize: 12.5 }}
                    value={it.qty}
                    onChange={(e) => updateItem(idx, { qty: e.target.value })}
                  />
                  <input
                    className="swld-input"
                    type="number"
                    min="0"
                    style={{ padding: "8px 8px", fontSize: 12.5 }}
                    placeholder="Rate ₹"
                    value={it.rate}
                    onChange={(e) => updateItem(idx, { rate: e.target.value })}
                  />
                  <button
                    type="button"
                    className="swld-btn swld-btn-danger swld-btn-sm"
                    style={{ padding: "7px 8px" }}
                    onClick={() => removeItem(idx)}
                    title="Remove row"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Tax, Discount, Payment */}
          <div className="swld-form-grid" style={{ borderTop: "1px solid var(--d-border)", paddingTop: 14, marginBottom: 14 }}>
            <div className="swld-field">
              <label className="swld-label">GST / Tax Mode</label>
              <select
                className="swld-select"
                value={form.taxMode}
                onChange={(e) => setForm({ ...form, taxMode: e.target.value })}
              >
                {TAX_MODES.map((m) => (
                  <option key={m.id} value={m.id}>{m.label}</option>
                ))}
              </select>
            </div>
            {form.taxMode === "custom" ? (
              <div className="swld-field">
                <label className="swld-label">Custom Tax Rate (%)</label>
                <input
                  className="swld-input"
                  type="number"
                  min="0"
                  max="100"
                  value={form.customTaxRate}
                  onChange={(e) => setForm({ ...form, customTaxRate: e.target.value })}
                />
              </div>
            ) : (
              <div className="swld-field">
                <label className="swld-label">Your GSTIN (Optional)</label>
                <input
                  className="swld-input"
                  style={{ textTransform: "uppercase" }}
                  placeholder="10XXXXX0000X1Z5"
                  value={form.companyGstin}
                  onChange={(e) => setForm({ ...form, companyGstin: e.target.value })}
                />
              </div>
            )}

            <div className="swld-field">
              <label className="swld-label">Discount</label>
              <div style={{ display: "flex", gap: 6 }}>
                <select
                  className="swld-select"
                  style={{ width: 68 }}
                  value={form.discountType}
                  onChange={(e) => setForm({ ...form, discountType: e.target.value })}
                >
                  <option value="flat">₹</option>
                  <option value="percent">%</option>
                </select>
                <input
                  className="swld-input"
                  type="number"
                  min="0"
                  value={form.discountValue}
                  onChange={(e) => setForm({ ...form, discountValue: e.target.value })}
                />
              </div>
            </div>
            <div className="swld-field">
              <label className="swld-label">Amount Paid / Advance (₹)</label>
              <input
                className="swld-input"
                type="number"
                min="0"
                value={form.amountPaid}
                onChange={(e) => setForm({ ...form, amountPaid: e.target.value })}
              />
            </div>

            <div className="swld-field">
              <label className="swld-label">Place of Supply</label>
              <input
                className="swld-input"
                placeholder="Bihar (10)"
                value={form.placeOfSupply}
                onChange={(e) => setForm({ ...form, placeOfSupply: e.target.value })}
              />
            </div>
            <div className="swld-field">
              <label className="swld-label">UPI ID (for Scan-to-Pay QR)</label>
              <input
                className="swld-input"
                placeholder="name@okaxis"
                value={form.upiId}
                onChange={(e) => setForm({ ...form, upiId: e.target.value })}
              />
            </div>

            <div className="swld-field">
              <label className="swld-label">Bank Name</label>
              <input
                className="swld-input"
                placeholder="e.g. HDFC Bank"
                value={form.bankName}
                onChange={(e) => setForm({ ...form, bankName: e.target.value })}
              />
            </div>
            <div className="swld-field">
              <label className="swld-label">Account Number</label>
              <input
                className="swld-input"
                value={form.bankAccountNo}
                onChange={(e) => setForm({ ...form, bankAccountNo: e.target.value })}
              />
            </div>
            <div className="swld-field">
              <label className="swld-label">IFSC Code</label>
              <input
                className="swld-input"
                style={{ textTransform: "uppercase" }}
                value={form.bankIfsc}
                onChange={(e) => setForm({ ...form, bankIfsc: e.target.value })}
              />
            </div>
            <div className="swld-field">
              <label className="swld-label">Account Holder Name</label>
              <input
                className="swld-input"
                value={form.bankAccountName}
                onChange={(e) => setForm({ ...form, bankAccountName: e.target.value })}
              />
            </div>

            <div className="swld-field swld-col-span-2">
              <label className="swld-label">Terms &amp; Conditions</label>
              <textarea
                className="swld-textarea"
                style={{ minHeight: 70 }}
                value={form.terms}
                onChange={(e) => setForm({ ...form, terms: e.target.value })}
              />
            </div>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 10,
              paddingTop: 14,
              borderTop: "1px solid var(--d-border)",
            }}
          >
            <div style={{ fontSize: 13 }}>
              <span style={{ color: "var(--d-muted)" }}>Grand Total: </span>
              <strong style={{ color: "var(--d-heading)", fontSize: 16 }}>{formatINR(totals.grandTotal)}</strong>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" className="swld-btn swld-btn-primary" onClick={handleSave}>
                <Save size={14} /> {form.id ? "Update Invoice" : "Save Invoice"}
              </button>
              <button
                type="button"
                disabled={downloading}
                className="swld-btn swld-btn-ghost"
                onClick={handleDownloadPdf}
              >
                <Download size={14} /> {downloading ? "Generating..." : "Download A4 PDF"}
              </button>
              <button
                type="button"
                className="swld-btn swld-btn-ghost"
                onClick={() => openEmailModal(form)}
              >
                <Mail size={14} /> {form.status === "Paid" ? "Email Paid PDF" : "Email PDF"}
              </button>
              {form.status !== "Paid" && (
                <button
                  type="button"
                  className="swld-btn swld-btn-ghost"
                  onClick={() => openPaymentModal(form)}
                >
                  <CreditCard size={14} /> Record Payment
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right: Exact A4 Print Preview */}
        <div
          className="swld-doc-preview swld-print-area"
          ref={previewRef}
          style={{ borderRadius: 6, border: "1px solid #cbd5e1" }}
        >
          <InvoiceA4Sheet inv={form} settings={db.settings} />
        </div>
      </div>

      {/* Saved Invoice History */}
      <div className="swld-card">
        <div className="swld-card-head">
          <div className="swld-card-title">Saved Invoices</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <div className="swld-search-wrap" style={{ minWidth: 200 }}>
              <Search size={14} />
              <input
                className="swld-input"
                placeholder="Search invoice #, client..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              className="swld-select"
              style={{ width: 120 }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="All">All Status</option>
              {INVOICE_STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>

        {filteredInvoices.length === 0 ? (
          <div style={{ padding: 28, textAlign: "center", color: "var(--d-subtle)", fontSize: 13 }}>
            {invoices.length === 0
              ? "No invoices saved yet. Fill out the form above and click Save Invoice."
              : "No invoices match your filter."}
          </div>
        ) : (
          <div className="swld-table-wrap">
            <table className="swld-table">
              <thead>
                <tr>
                  <th>Invoice No</th>
                  <th>Client &amp; Project</th>
                  <th>Date</th>
                  <th>Total</th>
                  <th>Balance Due</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredInvoices.map((inv) => {
                  const t = computeInvoiceTotals(inv);
                  return (
                    <tr key={inv.id}>
                      <td style={{ fontFamily: "ui-monospace, monospace", fontWeight: 700, color: "var(--d-teal-text)", whiteSpace: "nowrap" }}>
                        {inv.invoiceNo}
                      </td>
                      <td>
                        <div style={{ fontWeight: 700, color: "var(--d-heading)" }}>{inv.clientName}</div>
                        <div style={{ fontSize: 11.5, color: "var(--d-subtle)" }}>{inv.projectRef || "—"}</div>
                        {(inv.paymentMode || inv.paymentRef) && (
                          <div style={{ fontSize: 10.5, color: "var(--d-muted)", marginTop: 2, fontFamily: "ui-monospace, monospace" }}>
                            {[inv.paymentMode, inv.paymentRef ? `Ref: ${inv.paymentRef}` : ""].filter(Boolean).join(" · ")}
                          </div>
                        )}
                        {inv.sentToEmail && (
                          <div style={{ fontSize: 11, color: "var(--d-teal-text)", marginTop: 2 }}>
                            Emailed to {inv.sentToEmail}
                          </div>
                        )}
                      </td>
                      <td style={{ whiteSpace: "nowrap", fontSize: 12.5 }}>{formatDate(inv.issueDate)}</td>
                      <td style={{ fontWeight: 700, whiteSpace: "nowrap" }}>{formatINR(t.grandTotal)}</td>
                      <td style={{ fontWeight: 700, whiteSpace: "nowrap", color: t.balanceDue > 0 && inv.status !== "Paid" ? "var(--d-warn)" : "var(--d-success)" }}>
                        {inv.status === "Paid" ? formatINR(0) : formatINR(t.balanceDue)}
                      </td>
                      <td>
                        <span className={`swld-badge ${statusBadge(inv.status)}`}>{inv.status}</span>
                      </td>
                      <td>
                        <div className="swld-row-actions">
                          <button type="button" className="swld-btn swld-btn-ghost swld-btn-sm" onClick={() => setForm(inv)}>
                            Open
                          </button>
                          <button
                            type="button"
                            className="swld-btn swld-btn-ghost swld-btn-sm"
                            onClick={() => openEmailModal(inv)}
                            title={inv.status === "Paid" ? "Email Paid Invoice / Receipt PDF" : "Email invoice PDF"}
                          >
                            <Mail size={13} /> {inv.status === "Paid" ? "Send Paid" : "Email"}
                          </button>
                          {inv.status !== "Paid" && (
                            <button type="button" className="swld-btn swld-btn-primary swld-btn-sm" onClick={() => openPaymentModal(inv)}>
                              <CreditCard size={13} /> {inv.status === "Partial" ? "Add Payment" : "Mark Paid"}
                            </button>
                          )}
                          <button type="button" className="swld-btn swld-btn-danger swld-btn-sm" onClick={() => deleteInvoice(inv)}>
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {payModalInvoice && (() => {
        const pt = computeInvoiceTotals(payModalInvoice);
        const prevPaid = Math.max(0, Number(payModalInvoice.amountPaid || 0));
        const recvNow = Math.max(0, Number(payForm.amount) || 0);
        const totalAfter = Math.min(pt.grandTotal, prevPaid + recvNow);
        const dueAfter = Math.max(0, pt.grandTotal - totalAfter);
        const resultingStatus = dueAfter === 0 && recvNow > 0 ? "Paid" : "Partial";
        const remainingBefore = Math.max(0, pt.grandTotal - prevPaid);

        return (
          <div className="swld-modal-backdrop" onClick={() => setPayModalInvoice(null)}>
            <div className="swld-modal" style={{ maxWidth: 540 }} onClick={(e) => e.stopPropagation()}>
              <div className="swld-modal-head">
                <div>
                  <div className="swld-modal-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <CreditCard size={17} /> Record Invoice Payment
                  </div>
                  <div style={{ fontSize: 11.5, color: "var(--d-muted)" }}>
                    {payModalInvoice.invoiceNo} — {payModalInvoice.clientName}
                  </div>
                </div>
                <button type="button" className="swld-icon-btn" onClick={() => setPayModalInvoice(null)}>
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleConfirmPayment} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                {/* Live Calculation Strip */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(4, 1fr)",
                    gap: 8,
                    padding: "10px 12px",
                    borderRadius: 10,
                    background: "var(--d-soft)",
                    border: "1px solid var(--d-border)",
                    fontSize: 11.5,
                  }}
                >
                  <div>
                    <div style={{ color: "var(--d-muted)", fontSize: 10 }}>Invoice Total</div>
                    <strong style={{ color: "var(--d-heading)" }}>{formatINR(pt.grandTotal)}</strong>
                  </div>
                  <div>
                    <div style={{ color: "var(--d-muted)", fontSize: 10 }}>Already Paid</div>
                    <strong style={{ color: "#059669" }}>{formatINR(prevPaid)}</strong>
                  </div>
                  <div>
                    <div style={{ color: "var(--d-muted)", fontSize: 10 }}>Due After</div>
                    <strong style={{ color: dueAfter > 0 ? "#b91c1c" : "#047857" }}>{formatINR(dueAfter)}</strong>
                  </div>
                  <div>
                    <div style={{ color: "var(--d-muted)", fontSize: 10 }}>New Status</div>
                    <span className={`swld-badge ${resultingStatus === "Paid" ? "swld-badge-success" : "swld-badge-warn"}`}>
                      {resultingStatus}
                    </span>
                  </div>
                </div>

                {payError && (
                  <div style={{ padding: "9px 12px", borderRadius: 9, background: "#fef2f2", border: "1px solid #fecaca", color: "#991b1b", fontSize: 12.5, fontWeight: 600 }}>
                    {payError}
                  </div>
                )}

                <div className="swld-form-grid">
                  <div className="swld-field">
                    <label className="swld-label">Amount Received Now (₹) *</label>
                    <input
                      className="swld-input"
                      type="number"
                      min="1"
                      step="0.01"
                      required
                      value={payForm.amount}
                      onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                    />
                    <div style={{ display: "flex", gap: 5, marginTop: 4 }}>
                      <button type="button" className="swld-badge swld-badge-neutral" style={{ cursor: "pointer", border: "1px solid var(--d-border)" }} onClick={() => setPayForm({ ...payForm, amount: String(remainingBefore) })}>
                        Full Due
                      </button>
                      <button type="button" className="swld-badge swld-badge-neutral" style={{ cursor: "pointer", border: "1px solid var(--d-border)" }} onClick={() => setPayForm({ ...payForm, amount: String(Math.round(remainingBefore * 0.5)) })}>
                        50%
                      </button>
                      <button type="button" className="swld-badge swld-badge-neutral" style={{ cursor: "pointer", border: "1px solid var(--d-border)" }} onClick={() => setPayForm({ ...payForm, amount: String(Math.round(remainingBefore * 0.25)) })}>
                        25%
                      </button>
                    </div>
                  </div>
                  <div className="swld-field">
                    <label className="swld-label">Payment Date *</label>
                    <input
                      className="swld-input"
                      type="date"
                      required
                      value={payForm.date}
                      onChange={(e) => setPayForm({ ...payForm, date: e.target.value })}
                    />
                  </div>
                  <div className="swld-field">
                    <label className="swld-label">Payment Mode *</label>
                    <select
                      className="swld-select"
                      value={payForm.mode}
                      onChange={(e) => setPayForm({ ...payForm, mode: e.target.value })}
                    >
                      {INVOICE_PAYMENT_MODES.map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  </div>
                  {payForm.mode === "Other" ? (
                    <div className="swld-field">
                      <label className="swld-label">Specify Mode *</label>
                      <input
                        className="swld-input"
                        required
                        placeholder="e.g. Razorpay, PayPal, DD"
                        value={payForm.customMode}
                        onChange={(e) => setPayForm({ ...payForm, customMode: e.target.value })}
                      />
                    </div>
                  ) : (
                    <div className="swld-field">
                      <label className="swld-label">
                        Transaction / UTR / Ref ID {payForm.mode === "Cash" ? "(optional)" : "*"}
                      </label>
                      <input
                        className="swld-input"
                        placeholder={payForm.mode === "Cheque" ? "Cheque No." : "e.g. UTR / UPI Ref ID"}
                        style={{ fontFamily: "ui-monospace, monospace" }}
                        value={payForm.referenceId}
                        onChange={(e) => setPayForm({ ...payForm, referenceId: e.target.value })}
                      />
                    </div>
                  )}
                  {payForm.mode === "Other" && (
                    <div className="swld-field swld-col-span-2">
                      <label className="swld-label">Transaction / Reference ID *</label>
                      <input
                        className="swld-input"
                        placeholder="e.g. Order / Txn / Reference ID"
                        style={{ fontFamily: "ui-monospace, monospace" }}
                        value={payForm.referenceId}
                        onChange={(e) => setPayForm({ ...payForm, referenceId: e.target.value })}
                      />
                    </div>
                  )}
                  <div className="swld-field swld-col-span-2">
                    <label className="swld-label">Payment Note / Remarks (optional)</label>
                    <input
                      className="swld-input"
                      placeholder="e.g. Received in company current account"
                      value={payForm.note}
                      onChange={(e) => setPayForm({ ...payForm, note: e.target.value })}
                    />
                  </div>
                </div>

                <div style={{ padding: "10px 12px", borderRadius: 10, border: "1px solid var(--d-border)", background: "var(--d-soft)", display: "flex", flexDirection: "column", gap: 8 }}>
                  <label style={{ display: "inline-flex", alignItems: "center", gap: 8, cursor: "pointer", fontSize: 12.5, fontWeight: 700 }}>
                    <input
                      type="checkbox"
                      checked={payForm.sendEmailAfter}
                      onChange={(e) => setPayForm({ ...payForm, sendEmailAfter: e.target.checked })}
                    />
                    <span>Email {resultingStatus === "Paid" ? "Paid Invoice / Receipt" : "Updated Partial Invoice"} PDF to client</span>
                  </label>
                  {payForm.sendEmailAfter && (
                    <input
                      className="swld-input"
                      type="email"
                      placeholder="Client email address"
                      value={payForm.clientEmail}
                      onChange={(e) => setPayForm({ ...payForm, clientEmail: e.target.value })}
                    />
                  )}
                </div>

                <div className="swld-modal-foot">
                  <button type="button" className="swld-btn swld-btn-ghost" onClick={() => setPayModalInvoice(null)}>
                    Cancel
                  </button>
                  <button type="submit" className="swld-btn swld-btn-primary">
                    <CheckCircle2 size={14} />{" "}
                    {resultingStatus === "Paid" ? "Save & Mark Paid" : `Save Partial (Due ${formatINR(dueAfter)})`}
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {emailTarget && (
        <SendDocumentEmailModal
          docLabel={emailTarget.status === "Paid" ? "Paid Invoice / Receipt" : emailTarget.status === "Partial" ? "Payment Receipt" : "Invoice"}
          refNo={emailTarget.invoiceNo || "Draft"}
          defaultEmail={emailTarget.clientEmail || ""}
          defaultName={emailTarget.contactPerson || emailTarget.clientName || ""}
          filename={`SmartWebLens-${emailTarget.status === "Paid" ? "Paid-Invoice" : "Invoice"}-${emailTarget.invoiceNo || "Draft"}.pdf`}
          sending={sendingEmail}
          onClose={() => setEmailTarget(null)}
          onSend={handleSendEmail}
        />
      )}

      {invoiceToDelete && (
        <ConfirmDeleteModal
          title="Move Invoice to Trash?"
          itemLabel={`${invoiceToDelete.invoiceNo} — ${invoiceToDelete.clientName}`}
          onConfirm={confirmDeleteInvoice}
          onCancel={() => setInvoiceToDelete(null)}
        />
      )}
    </div>
  );
}
