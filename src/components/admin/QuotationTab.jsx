"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Download,
  Mail,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
} from "lucide-react";
import {
  appendTrashItem,
  extractYear,
  formatDate,
  formatQuotationNo,
  todayISO,
  uid,
  updateAdminDB,
} from "@/lib/admin-store";
import { downloadElementAsPdf, generateElementPdfBase64 } from "@/lib/pdf-export";
import SendDocumentEmailModal from "./SendDocumentEmailModal";
import ConfirmDeleteModal from "./ConfirmDeleteModal";

const A4_W = 794;
const A4_H = 1123;

const QUOTE_STATUSES = ["Draft", "Sent", "Approved", "Rejected"];
const TAX_MODES = [
  { id: "none", label: "No GST (Net Estimate)" },
  { id: "gst_18", label: "GST @ 18%" },
  { id: "custom", label: "Custom GST (%)" },
];

const WORK_PRESETS = [
  {
    title: "Business Website",
    deliverable: "Custom Responsive Business Website (5–7 Pages, Mobile-Ready, Contact Forms, Basic SEO)",
    rate: 12000,
    timeline: "5–7 Days",
  },
  {
    title: "E-Commerce Store",
    deliverable: "E-Commerce Website (Product Catalog, Cart, UPI/Razorpay Checkout, Admin Panel)",
    rate: 25000,
    timeline: "12–15 Days",
  },
  {
    title: "Android / iOS App",
    deliverable: "Cross-Platform Mobile App (Flutter / React Native, Auth, Push Alerts, Admin Dashboard)",
    rate: 45000,
    timeline: "3–4 Weeks",
  },
  {
    title: "Custom CRM / Portal",
    deliverable: "Custom Web Application / Admin Dashboard with Cloud Database & Role-Based Access",
    rate: 35000,
    timeline: "2–3 Weeks",
  },
  {
    title: "UI/UX Design",
    deliverable: "Modern UI/UX Wireframes & High-Fidelity Design Prototypes (Desktop & Mobile)",
    rate: 7000,
    timeline: "4–5 Days",
  },
  {
    title: "Logo & Brand Kit",
    deliverable: "Professional Logo Design, Color Palette, Typography & Social Media Brand Kit",
    rate: 4500,
    timeline: "3 Days",
  },
  {
    title: "SEO & Speed Setup",
    deliverable: "On-Page SEO, Google Search Console, XML Sitemap, Schema Markup & Core Web Vitals",
    rate: 6000,
    timeline: "5 Days",
  },
  {
    title: "Domain & Hosting",
    deliverable: "Domain Registration (.in/.com), SSL Security Certificate & Cloud Hosting (1 Year)",
    rate: 4500,
    timeline: "1 Day",
  },
  {
    title: "Monthly AMC",
    deliverable: "Monthly Maintenance, Backups, Security Updates & Minor Content Changes",
    rate: 3000,
    timeline: "Monthly",
  },
];

const formatINR = (num) => {
  const n = Number(num || 0);
  return `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
};

const addDaysISO = (baseIso, days) => {
  const d = baseIso ? new Date(`${baseIso}T00:00:00`) : new Date();
  if (Number.isNaN(d.getTime())) return todayISO();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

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

const getNextQuoteNo = (quotations = [], dateStr = todayISO()) => {
  const year = extractYear(dateStr);
  const regex = new RegExp(`^SWL/QTN/${year}/(\\d+)$`, "i");
  let max = 0;
  for (const q of quotations) {
    const m = String(q.quoteNo || "").match(regex);
    if (m) {
      const n = Number(m[1]);
      if (n > max) max = n;
    }
  }
  return formatQuotationNo(dateStr, max + 1);
};

const computeQuoteTotals = (q) => {
  const items = Array.isArray(q.items) ? q.items : [];
  const subtotal = items.reduce(
    (sum, it) => sum + Number(it.qty || 0) * Number(it.rate || 0),
    0
  );
  const discRaw = Number(q.discountValue || 0);
  const discount =
    q.discountType === "percent"
      ? (subtotal * Math.min(100, Math.max(0, discRaw))) / 100
      : Math.max(0, discRaw);
  const taxable = Math.max(0, subtotal - discount);
  const taxRate =
    q.taxMode === "gst_18"
      ? 18
      : q.taxMode === "custom"
      ? Math.max(0, Number(q.customTaxRate || 0))
      : 0;
  const taxAmount = (taxable * taxRate) / 100;
  const grandTotal = Math.round(taxable + taxAmount);

  const m1 = Math.max(0, Number(q.milestone1Pct ?? 50));
  const m2 = Math.max(0, Number(q.milestone2Pct ?? 30));
  const m3 = Math.max(0, 100 - m1 - m2);

  return {
    subtotal,
    discount,
    taxable,
    taxRate,
    taxAmount,
    grandTotal,
    milestones: [
      { label: "Advance (Project Kick-off)", pct: m1, amount: Math.round((grandTotal * m1) / 100) },
      { label: "Mid-Project / Design Sign-off", pct: m2, amount: Math.round((grandTotal * m2) / 100) },
      {
        label: "Final Delivery / Go-Live",
        pct: m3,
        amount: Math.max(0, grandTotal - Math.round((grandTotal * m1) / 100) - Math.round((grandTotal * m2) / 100)),
      },
    ].filter((m) => m.pct > 0),
  };
};

const makeEmptyQuotation = (quotations = [], client = null) => {
  const issueDate = todayISO();
  return {
    id: null,
    quoteNo: getNextQuoteNo(quotations, issueDate),
    issueDate,
    validUntil: addDaysISO(issueDate, 15),
    status: "Draft",
    clientIdRef: client?.clientId && client.clientId !== "PENDING" ? client.clientId : "",
    clientName: client?.companyName || "",
    contactPerson: client?.contactName || "",
    clientPhone: client?.contactPhone || "",
    clientEmail: client?.contactEmail || "",
    clientAddress: client?.address || "",
    projectTitle: client?.projectName || client?.projectType || "Website Design & Development",
    timeline: "7–10 Working Days",
    summary:
      "Thank you for considering SmartWebLens as your digital partner. Based on our discussion, we are pleased to submit this tailored proposal outlining the project scope, deliverables, estimated budget, and execution timeline.",
    taxMode: "none",
    customTaxRate: 18,
    discountType: "flat",
    discountValue: 0,
    milestone1Pct: 50,
    milestone2Pct: 30,
    items: [
      {
        id: uid("qit"),
        description: WORK_PRESETS[0].deliverable,
        qty: 1,
        rate: WORK_PRESETS[0].rate,
      },
    ],
    terms:
      "1. This quotation is valid for 15 days from the date of issue.\n2. Includes up to 2 rounds of revisions per milestone and 30 days of free post-launch bug support.\n3. Third-party charges (paid plugins, SMS/WhatsApp API credits, renewal costs) are billed separately unless listed above.\n4. Full source code and account ownership transfer upon 100% final payment.",
  };
};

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

// Official SmartWebLens Letterhead A4 Quotation Sheet
function QuotationA4Sheet({ q, settings }) {
  const s = settings || {};
  const companyUpper = (s.companyName || "SMART WEB LENS").toUpperCase();
  const t = computeQuoteTotals(q);

  return (
    <ScaledA4Frame>
      <div
        style={{
          width: A4_W,
          height: A4_H,
          background: "#ffffff",
          color: "#1e293b",
          fontFamily: "var(--font-body), Inter, Arial, sans-serif",
          boxSizing: "border-box",
          display: "flex",
          flexDirection: "column",
          position: "relative",
          overflow: "hidden",
        }}
      >
        {/* Top Letterhead Brand Strip */}
        <div
          style={{
            height: 7,
            background: "linear-gradient(90deg, #0b3d5c 0%, #00897b 70%, #2dd4bf 100%)",
          }}
        />

        {/* Body Content */}
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            padding: "24px 38px 18px",
            boxSizing: "border-box",
          }}
        >
          {/* Official SmartWebLens Letterhead Header */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 16,
              borderBottom: "2.5px solid #0b3d5c",
              paddingBottom: 14,
              marginBottom: 14,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <img
                src="/swl2.PNG?v=3"
                alt={s.companyName || "Smart Web Lens"}
                style={{ height: 50, width: "auto", objectFit: "contain", display: "block" }}
              />
              <div>
                <div
                  style={{
                    fontFamily: "var(--font-head)",
                    fontSize: 20,
                    fontWeight: 900,
                    letterSpacing: "0.03em",
                    color: "#0b3d5c",
                    lineHeight: 1.15,
                  }}
                >
                  {companyUpper}
                </div>
                <div
                  style={{
                    fontSize: 10.5,
                    fontWeight: 800,
                    letterSpacing: "0.09em",
                    color: "#00897b",
                    marginTop: 2,
                  }}
                >
                  DIGITAL SOLUTIONS
                </div>
                <div style={{ fontSize: 10, color: "#475569", marginTop: 2 }}>
                  Web Development | App Development | SEO
                </div>
              </div>
            </div>

            <div style={{ textAlign: "right", fontSize: 10.5, color: "#334155", lineHeight: 1.55 }}>
              <div style={{ fontWeight: 800, color: "#0b3d5c", letterSpacing: "0.05em" }}>CONTACT</div>
              <div>Phone: {s.phone || "+91 70701 74487"}</div>
              <div>Email: {s.email || "info@smartweblens.in"}</div>
              <div>Website: {s.website || "www.smartweblens.in"}</div>
            </div>
          </div>

          {/* Ref & Date Row */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: 11.5,
              color: "#1e293b",
              marginBottom: 12,
            }}
          >
            <div>
              <strong>Ref. No.:</strong>{" "}
              <span style={{ fontFamily: "ui-monospace, monospace", fontWeight: 700, color: "#0b3d5c" }}>
                {q.quoteNo}
              </span>
            </div>
            <div style={{ display: "flex", gap: 18 }}>
              <span>
                <strong>Date:</strong> {formatDate(q.issueDate)}
              </span>
              <span>
                <strong>Valid Until:</strong> {formatDate(q.validUntil)}
              </span>
            </div>
          </div>

          {/* Centered Title Banner */}
          <div
            style={{
              textAlign: "center",
              margin: "4px 0 14px",
              padding: "9px 14px",
              borderRadius: 8,
              background: "linear-gradient(90deg, #eff8f7 0%, #e4f5f3 50%, #eff8f7 100%)",
              border: "1px solid #cceae6",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-head)",
                fontSize: 17,
                fontWeight: 900,
                letterSpacing: "0.09em",
                color: "#0b3d5c",
              }}
            >
              PROJECT QUOTATION &amp; BUDGET PROPOSAL
            </div>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: "#00897b", marginTop: 2 }}>
              {q.projectTitle || "Custom Digital Solution"}
            </div>
          </div>

          {/* Prepared For + Quick Project Info */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1.35fr 1fr",
              gap: 16,
              padding: "12px 14px",
              borderRadius: 8,
              border: "1px solid #e2e8f0",
              background: "#f8fafc",
              marginBottom: 12,
              fontSize: 11.5,
            }}
          >
            <div>
              <div style={{ fontSize: 9.8, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.08em", color: "#00897b", marginBottom: 4 }}>
                Prepared For
              </div>
              <div style={{ fontSize: 13.5, fontWeight: 800, color: "#0f172a" }}>
                {q.clientName || "Client / Company Name"}
              </div>
              {q.contactPerson && <div style={{ color: "#334155" }}>Attn: {q.contactPerson}</div>}
              {(q.clientPhone || q.clientEmail) && (
                <div style={{ color: "#475569" }}>
                  {[q.clientPhone, q.clientEmail].filter(Boolean).join(" · ")}
                </div>
              )}
              {q.clientAddress && <div style={{ color: "#64748b", fontSize: 11 }}>{q.clientAddress}</div>}
            </div>
            <div style={{ borderLeft: "1px solid #cbd5e1", paddingLeft: 14 }}>
              <div style={{ fontSize: 9.8, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.08em", color: "#00897b", marginBottom: 4 }}>
                Proposal Summary
              </div>
              <div style={{ marginBottom: 3 }}>
                Estimated Timeline: <strong style={{ color: "#0f172a" }}>{q.timeline || "7–10 Working Days"}</strong>
              </div>
              <div style={{ marginBottom: 3 }}>
                Total Investment:{" "}
                <strong style={{ color: "#0b3d5c", fontSize: 12.8 }}>{formatINR(t.grandTotal)}</strong>
              </div>
              {q.clientIdRef && (
                <div>
                  Client ID:{" "}
                  <strong style={{ fontFamily: "ui-monospace, monospace", color: "#0f172a" }}>
                    {q.clientIdRef}
                  </strong>
                </div>
              )}
            </div>
          </div>

          {/* Executive Summary */}
          {q.summary && (
            <p style={{ fontSize: 11.4, lineHeight: 1.58, color: "#334155", margin: "0 0 13px", textAlign: "justify" }}>
              {q.summary}
            </p>
          )}

          {/* Budget & Scope Table */}
          <div style={{ fontSize: 10.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.08em", color: "#0b3d5c", marginBottom: 6 }}>
            Scope of Work &amp; Budget Breakdown
          </div>
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              fontSize: 11.3,
              marginBottom: 12,
            }}
          >
            <thead>
              <tr style={{ background: "#0b3d5c", color: "#ffffff" }}>
                <th style={{ padding: "8px 8px", textAlign: "center", width: 34, fontSize: 10 }}>#</th>
                <th style={{ padding: "8px 10px", textAlign: "left", fontSize: 10, letterSpacing: "0.04em" }}>
                  WORK / DELIVERABLE DESCRIPTION
                </th>
                <th style={{ padding: "8px 8px", textAlign: "center", width: 52, fontSize: 10 }}>QTY</th>
                <th style={{ padding: "8px 10px", textAlign: "right", width: 96, fontSize: 10 }}>RATE (₹)</th>
                <th style={{ padding: "8px 10px", textAlign: "right", width: 104, fontSize: 10 }}>AMOUNT (₹)</th>
              </tr>
            </thead>
            <tbody>
              {(q.items || []).map((it, idx) => {
                const lineAmt = Number(it.qty || 0) * Number(it.rate || 0);
                return (
                  <tr
                    key={it.id || idx}
                    style={{
                      background: idx % 2 === 1 ? "#f8fafc" : "#ffffff",
                      borderBottom: "1px solid #e2e8f0",
                    }}
                  >
                    <td style={{ padding: "8px 8px", textAlign: "center", color: "#64748b", fontWeight: 600 }}>
                      {idx + 1}
                    </td>
                    <td style={{ padding: "8px 10px", color: "#0f172a", fontWeight: 500, lineHeight: 1.45, whiteSpace: "pre-wrap" }}>
                      {it.description || "Deliverable"}
                    </td>
                    <td style={{ padding: "8px 8px", textAlign: "center", color: "#334155" }}>
                      {Number(it.qty || 0)}
                    </td>
                    <td style={{ padding: "8px 10px", textAlign: "right", color: "#334155" }}>
                      {Number(it.rate || 0).toLocaleString("en-IN")}
                    </td>
                    <td style={{ padding: "8px 10px", textAlign: "right", fontWeight: 700, color: "#0f172a" }}>
                      {lineAmt.toLocaleString("en-IN")}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {/* Budget Summary + Words */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1.25fr 1fr",
              gap: 16,
              alignItems: "start",
              marginBottom: 12,
            }}
          >
            <div
              style={{
                padding: "10px 12px",
                borderRadius: 8,
                background: "#f0f9f8",
                border: "1px solid #cceae6",
              }}
            >
              <div style={{ fontSize: 9.5, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", color: "#00897b", marginBottom: 3 }}>
                Estimated Budget in Words
              </div>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: "#0f172a", lineHeight: 1.4 }}>
                {amountInWordsINR(t.grandTotal)}
              </div>
            </div>

            <div style={{ fontSize: 11.3 }}>
              <div style={{ display: "flex", justifyContent: "space-between", padding: "3px 6px", color: "#475569" }}>
                <span>Subtotal</span>
                <span style={{ fontWeight: 600, color: "#0f172a" }}>{formatINR(t.subtotal)}</span>
              </div>
              {t.discount > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", padding: "3px 6px", color: "#059669" }}>
                  <span>Discount{q.discountType === "percent" ? ` (${q.discountValue}%)` : ""}</span>
                  <span style={{ fontWeight: 600 }}>- {formatINR(t.discount)}</span>
                </div>
              )}
              {t.taxRate > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", padding: "3px 6px", color: "#475569" }}>
                  <span>GST @ {t.taxRate}%</span>
                  <span>{formatINR(t.taxAmount)}</span>
                </div>
              )}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "8px 12px",
                  marginTop: 4,
                  borderRadius: 7,
                  background: "#0b3d5c",
                  color: "#ffffff",
                  fontSize: 13.5,
                  fontWeight: 800,
                }}
              >
                <span>Total Budget</span>
                <span>{formatINR(t.grandTotal)}</span>
              </div>
            </div>
          </div>

          {/* Payment Milestones */}
          {t.milestones.length > 0 && (
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 10.2, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.08em", color: "#0b3d5c", marginBottom: 6 }}>
                Payment Schedule / Milestones
              </div>
              <div style={{ display: "grid", gridTemplateColumns: `repeat(${t.milestones.length}, 1fr)`, gap: 8 }}>
                {t.milestones.map((m, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: "8px 10px",
                      borderRadius: 8,
                      border: "1px solid #e2e8f0",
                      background: "#f8fafc",
                    }}
                  >
                    <div style={{ fontSize: 10, fontWeight: 800, color: "#00897b" }}>
                      {m.pct}% · Phase {idx + 1}
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 800, color: "#0f172a", margin: "2px 0" }}>
                      {formatINR(m.amount)}
                    </div>
                    <div style={{ fontSize: 9.8, color: "#64748b", lineHeight: 1.35 }}>
                      {m.label}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Terms & Dual Sign-off pinned cleanly toward bottom */}
          <div style={{ marginTop: "auto" }}>
            {q.terms && (
              <div style={{ paddingTop: 8, borderTop: "1px solid #e2e8f0", marginBottom: 14 }}>
                <div style={{ fontSize: 9.8, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.08em", color: "#0b3d5c", marginBottom: 3 }}>
                  Terms &amp; Notes
                </div>
                <div style={{ fontSize: 10.2, color: "#475569", lineHeight: 1.5, whiteSpace: "pre-wrap" }}>
                  {q.terms}
                </div>
              </div>
            )}

            {/* Dual Acceptance Sign-off */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-end",
                gap: 36,
                paddingTop: 6,
              }}
            >
              <div style={{ width: 220, textAlign: "center" }}>
                <div style={{ fontSize: 10, color: "#64748b", marginBottom: 2 }}>
                  For <strong>{s.companyName || "SmartWebLens"}</strong>
                </div>
                <div style={{ height: 46, display: "flex", alignItems: "flex-end", justifyContent: "center", marginBottom: 4 }}>
                  {s.signatorySignature ? (
                    <img
                      src={s.signatorySignature}
                      alt={s.signatoryName || "Authorized Signatory"}
                      style={{
                        maxHeight: 46,
                        maxWidth: 165,
                        objectFit: "contain",
                        display: "block",
                        mixBlendMode: "multiply",
                      }}
                    />
                  ) : (
                    <div style={{ fontFamily: "Georgia, serif", fontStyle: "italic", fontSize: 18, color: "#0b245b", fontWeight: 700 }}>
                      {s.signatoryName || s.companyName || "SmartWebLens"}
                    </div>
                  )}
                </div>
                <div style={{ borderTop: "1.5px solid #475569", paddingTop: 4 }}>
                  <div style={{ fontSize: 11, fontWeight: 800, color: "#0f172a" }}>
                    {s.signatoryName || "DIRECTOR"}
                  </div>
                  <div style={{ fontSize: 9.8, color: "#64748b" }}>
                    Authorized Signatory
                  </div>
                </div>
              </div>

              <div style={{ width: 220, textAlign: "center" }}>
                <div style={{ fontSize: 10, color: "#64748b", marginBottom: 2 }}>
                  Accepted By <strong>{q.clientName || "Client"}</strong>
                </div>
                <div style={{ height: 46, marginBottom: 4 }} />
                <div style={{ borderTop: "1.5px solid #475569", paddingTop: 4 }}>
                  <div style={{ fontSize: 11, fontWeight: 800, color: "#0f172a" }}>
                    Client Signature &amp; Stamp
                  </div>
                  <div style={{ fontSize: 9.8, color: "#64748b" }}>
                    Date: ____ / ____ / {extractYear(q.issueDate)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Official Letterhead Bottom Footer Bar */}
        <div
          style={{
            background: "#0b3d5c",
            color: "#e2e8f0",
            padding: "9px 38px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: 9.8,
            letterSpacing: "0.02em",
          }}
        >
          <span>{s.address || "Murlichack, Bailey Road, Patna, Bihar 800014, India"}</span>
          <span style={{ color: "#5eead4", fontWeight: 700 }}>
            {s.website || "www.smartweblens.in"} · {s.email || "info@smartweblens.in"}
          </span>
        </div>
      </div>
    </ScaledA4Frame>
  );
}

export default function QuotationTab({
  db,
  session,
  notify,
  initialClient = null,
  onConvertToInvoice,
}) {
  const quotations = useMemo(() => db.quotations || [], [db.quotations]);
  const clients = useMemo(() => db.clients || [], [db.clients]);

  const [form, setForm] = useState(() =>
    makeEmptyQuotation(quotations, initialClient)
  );
  const [downloading, setDownloading] = useState(false);
  const [emailTarget, setEmailTarget] = useState(null);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [quoteToDelete, setQuoteToDelete] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const previewRef = useRef(null);

  const totals = useMemo(() => computeQuoteTotals(form), [form]);

  const summary = useMemo(() => {
    let totalPipeline = 0;
    let approvedCount = 0;
    let approvedValue = 0;
    for (const q of quotations) {
      const t = computeQuoteTotals(q);
      totalPipeline += t.grandTotal;
      if (q.status === "Approved") {
        approvedCount += 1;
        approvedValue += t.grandTotal;
      }
    }
    return { count: quotations.length, totalPipeline, approvedCount, approvedValue };
  }, [quotations]);

  const filteredQuotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return quotations.filter((item) => {
      if (statusFilter !== "All" && item.status !== statusFilter) return false;
      if (!q) return true;
      return [item.quoteNo, item.clientName, item.contactPerson, item.projectTitle]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [quotations, search, statusFilter]);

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
      projectTitle: found.projectName || found.projectType || prev.projectTitle,
    }));
    if (found.status === "Blacklisted") {
      notify(
        `Warning: ${found.companyName} is BLACKLISTED${found.blacklistReason ? ` (${found.blacklistReason})` : ""}`
      );
    } else {
      notify(`Loaded client: ${found.companyName}`);
    }
  };

  const addPreset = (preset) => {
    setForm((prev) => ({
      ...prev,
      projectTitle: prev.items.length === 0 ? preset.title : prev.projectTitle,
      timeline: preset.timeline && prev.items.length <= 1 ? preset.timeline : prev.timeline,
      items: [
        ...prev.items,
        { id: uid("qit"), description: preset.deliverable, qty: 1, rate: preset.rate },
      ],
    }));
  };

  const updateItem = (idx, patch) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((it, i) => (i === idx ? { ...it, ...patch } : it)),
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
    const t = computeQuoteTotals(form);
    const record = {
      ...form,
      id: form.id || uid("qtn"),
      quoteNo: form.quoteNo.trim().toUpperCase() || getNextQuoteNo(quotations, form.issueDate),
      grandTotal: t.grandTotal,
      updatedAt: new Date().toISOString(),
      createdAt: form.createdAt || new Date().toISOString(),
    };

    updateAdminDB(
      (prev) => ({
        ...prev,
        quotations: isEdit
          ? (prev.quotations || []).map((x) => (x.id === record.id ? record : x))
          : [record, ...(prev.quotations || [])],
      }),
      {
        actor: session?.name,
        type: "Quotation",
        message: `${isEdit ? "Updated" : "Created"} quotation ${record.quoteNo} for ${record.clientName} (${formatINR(record.grandTotal)}).`,
      }
    );
    setForm(record);
    notify(isEdit ? `Updated ${record.quoteNo}` : `Saved quotation ${record.quoteNo}`);
  };

  const handleDownloadPdf = async () => {
    if (!previewRef.current) return;
    setDownloading(true);
    try {
      const saved = await downloadElementAsPdf(previewRef.current, {
        filename: `SmartWebLens-Quotation-${form.quoteNo || "Proposal"}.pdf`,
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
      const t = computeQuoteTotals(active);
      const quoteNo = active.quoteNo || "Proposal";
      const { base64, filename } = await generateElementPdfBase64(previewRef.current, {
        filename: `SmartWebLens-Quotation-${quoteNo}.pdf`,
        orientation: "portrait",
        marginMm: 0,
        captureWidth: A4_W,
        captureHeight: A4_H,
      });

      const res = await fetch("/api/admin/send-document-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          docType: "quotation",
          docId: active.id || "",
          to,
          recipientName,
          refNo: quoteNo,
          title: active.projectTitle || "",
          amount: formatINR(t.grandTotal),
          validUntil: active.validUntil ? formatDate(active.validUntil) : "",
          message,
          pdfBase64: base64,
          filename,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || "Failed to send quotation email.");
      }

      if (active.id) {
        const sentAt = data.sentAt || new Date().toISOString();
        updateAdminDB((prev) => ({
          ...prev,
          quotations: (prev.quotations || []).map((x) =>
            x.id === active.id
              ? {
                  ...x,
                  sentToEmail: to,
                  sentAt,
                  status: x.status === "Draft" ? "Sent" : x.status,
                }
              : x
          ),
        }));
        if (form.id === active.id) {
          setForm((prev) => ({
            ...prev,
            sentToEmail: to,
            sentAt,
            status: prev.status === "Draft" ? "Sent" : prev.status,
          }));
        }
      }

      setEmailTarget(null);
      notify(`Quotation emailed to ${to}`);
    } catch (err) {
      notify(err?.message || "Failed to send quotation email.");
    } finally {
      setSendingEmail(false);
    }
  };

  const deleteQuote = (item) => {
    setQuoteToDelete(item);
  };

  const confirmDeleteQuote = () => {
    const item = quoteToDelete;
    if (!item) return;
    const t = computeQuoteTotals(item);
    updateAdminDB(
      (prev) => ({
        ...prev,
        quotations: (prev.quotations || []).filter((x) => x.id !== item.id),
        trash: appendTrashItem(prev, {
          entity: "quotations",
          label: `${item.quoteNo || "Quotation"} — ${item.clientName || "Client"}`,
          sublabel: [item.projectTitle, formatINR(t.grandTotal)].filter(Boolean).join(" · "),
          record: item,
          deletedBy: session?.name || "Admin",
        }),
      }),
      {
        actor: session?.name,
        type: "Quotation",
        message: `Moved quotation ${item.quoteNo} (${item.clientName}) to Trash.`,
      }
    );
    if (form.id === item.id) {
      setForm(makeEmptyQuotation(quotations.filter((x) => x.id !== item.id)));
    }
    setQuoteToDelete(null);
    notify(`Moved ${item.quoteNo} to Trash (restore anytime in 30 days)`);
  };

  const statusBadge = (s) => {
    if (s === "Approved") return "swld-badge-success";
    if (s === "Sent") return "swld-badge-info";
    if (s === "Rejected") return "swld-badge-danger";
    return "swld-badge-neutral";
  };

  return (
    <div>
      {/* KPI Row */}
      <div className="swld-kpi-grid" style={{ marginBottom: 16 }}>
        <div className="swld-kpi">
          <div>
            <div className="swld-kpi-label">Total Quotations</div>
            <div className="swld-kpi-value">{summary.count}</div>
          </div>
          <div className="swld-kpi-icon"><ClipboardList size={20} /></div>
        </div>
        <div className="swld-kpi">
          <div>
            <div className="swld-kpi-label">Pipeline Value</div>
            <div className="swld-kpi-value" style={{ fontSize: 21 }}>{formatINR(summary.totalPipeline)}</div>
          </div>
          <div className="swld-kpi-icon"><Plus size={20} /></div>
        </div>
        <div className="swld-kpi">
          <div>
            <div className="swld-kpi-label">Approved Proposals</div>
            <div className="swld-kpi-value">{summary.approvedCount}</div>
          </div>
          <div className="swld-kpi-icon" style={{ background: "var(--d-success-soft)", color: "var(--d-success)" }}>
            <CheckCircle2 size={20} />
          </div>
        </div>
        <div className="swld-kpi">
          <div>
            <div className="swld-kpi-label">Approved Value</div>
            <div className="swld-kpi-value" style={{ fontSize: 21, color: "var(--d-success)" }}>
              {formatINR(summary.approvedValue)}
            </div>
          </div>
          <div className="swld-kpi-icon" style={{ background: "var(--d-success-soft)", color: "var(--d-success)" }}>
            <Download size={20} />
          </div>
        </div>
      </div>

      {/* Builder + Live A4 Letterhead Preview */}
      <div className="swld-grid-split" style={{ marginBottom: 20 }}>
        <div className="swld-card">
          <div className="swld-card-head">
            <div>
              <div className="swld-card-title">Quotation / Budget Builder</div>
              <div className="swld-card-sub">
                Official SmartWebLens letterhead A4 proposal with auto-budget &amp; milestones.
              </div>
            </div>
            <button
              type="button"
              className="swld-btn swld-btn-ghost swld-btn-sm"
              onClick={() => setForm(makeEmptyQuotation(quotations))}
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
              <label className="swld-label">Quotation Ref No</label>
              <div style={{ display: "flex", gap: 6 }}>
                <input
                  className="swld-input"
                  style={{ fontFamily: "ui-monospace, monospace" }}
                  value={form.quoteNo}
                  onChange={(e) => setForm({ ...form, quoteNo: e.target.value })}
                />
                <button
                  type="button"
                  className="swld-btn swld-btn-ghost swld-btn-sm"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      quoteNo: getNextQuoteNo(quotations, prev.issueDate),
                    }))
                  }
                  title="Generate next number"
                >
                  <RefreshCw size={14} />
                </button>
              </div>
            </div>
            <div className="swld-field">
              <label className="swld-label">Proposal Status</label>
              <select
                className="swld-select"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                {QUOTE_STATUSES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>

            <div className="swld-field">
              <label className="swld-label">Issue Date</label>
              <input
                className="swld-input"
                type="date"
                value={form.issueDate}
                onChange={(e) => setForm({ ...form, issueDate: e.target.value })}
              />
            </div>
            <div className="swld-field">
              <label className="swld-label">Valid Until</label>
              <input
                className="swld-input"
                type="date"
                value={form.validUntil}
                onChange={(e) => setForm({ ...form, validUntil: e.target.value })}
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
              <label className="swld-label">Contact Person</label>
              <input
                className="swld-input"
                value={form.contactPerson}
                onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
              />
            </div>
            <div className="swld-field">
              <label className="swld-label">Phone</label>
              <input
                className="swld-input"
                value={form.clientPhone}
                onChange={(e) => setForm({ ...form, clientPhone: e.target.value })}
              />
            </div>
            <div className="swld-field">
              <label className="swld-label">Email</label>
              <input
                className="swld-input"
                value={form.clientEmail}
                onChange={(e) => setForm({ ...form, clientEmail: e.target.value })}
              />
            </div>
            <div className="swld-field swld-col-span-2">
              <label className="swld-label">Client Address</label>
              <input
                className="swld-input"
                placeholder="City, State & Pincode"
                value={form.clientAddress}
                onChange={(e) => setForm({ ...form, clientAddress: e.target.value })}
              />
            </div>

            <div className="swld-field">
              <label className="swld-label">Project Title</label>
              <input
                className="swld-input"
                placeholder="e.g. E-Commerce Store & Admin Panel"
                value={form.projectTitle}
                onChange={(e) => setForm({ ...form, projectTitle: e.target.value })}
              />
            </div>
            <div className="swld-field">
              <label className="swld-label">Estimated Timeline</label>
              <input
                className="swld-input"
                placeholder="e.g. 7–10 Working Days"
                value={form.timeline}
                onChange={(e) => setForm({ ...form, timeline: e.target.value })}
              />
            </div>

            <div className="swld-field swld-col-span-2">
              <label className="swld-label">Executive Summary</label>
              <textarea
                className="swld-textarea"
                style={{ minHeight: 68 }}
                value={form.summary}
                onChange={(e) => setForm({ ...form, summary: e.target.value })}
              />
            </div>
          </div>

          {/* Deliverables & Auto-Budget Items */}
          <div style={{ borderTop: "1px solid var(--d-border)", paddingTop: 14, marginBottom: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8, flexWrap: "wrap", gap: 6 }}>
              <label className="swld-label" style={{ margin: 0 }}>
                Add Work Items (Auto-Calculates Budget)
              </label>
              <button
                type="button"
                className="swld-btn swld-btn-ghost swld-btn-sm"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    items: [...prev.items, { id: uid("qit"), description: "", qty: 1, rate: 0 }],
                  }))
                }
              >
                <Plus size={13} /> Custom Item
              </button>
            </div>

            <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginBottom: 10 }}>
              {WORK_PRESETS.map((p) => (
                <button
                  key={p.title}
                  type="button"
                  onClick={() => addPreset(p)}
                  className="swld-badge swld-badge-teal"
                  style={{ cursor: "pointer", border: "1px solid var(--d-border)" }}
                >
                  + {p.title} ({formatINR(p.rate)})
                </button>
              ))}
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {(form.items || []).map((it, idx) => (
                <div
                  key={it.id || idx}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "minmax(0, 1.9fr) 58px 98px 32px",
                    gap: 6,
                    alignItems: "center",
                  }}
                >
                  <input
                    className="swld-input"
                    style={{ padding: "8px 10px", fontSize: 12.5 }}
                    placeholder="Work deliverable / scope description"
                    value={it.description}
                    onChange={(e) => updateItem(idx, { description: e.target.value })}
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
                    title="Remove item"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Discount, GST, Milestones */}
          <div className="swld-form-grid" style={{ borderTop: "1px solid var(--d-border)", paddingTop: 14, marginBottom: 14 }}>
            <div className="swld-field">
              <label className="swld-label">GST Option</label>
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
                <label className="swld-label">Custom GST (%)</label>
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
                <label className="swld-label">Discount</label>
                <div style={{ display: "flex", gap: 6 }}>
                  <select
                    className="swld-select"
                    style={{ width: 66 }}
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
            )}

            <div className="swld-field">
              <label className="swld-label">Advance Milestone (%)</label>
              <input
                className="swld-input"
                type="number"
                min="0"
                max="100"
                value={form.milestone1Pct}
                onChange={(e) => setForm({ ...form, milestone1Pct: e.target.value })}
              />
            </div>
            <div className="swld-field">
              <label className="swld-label">Mid-Review Milestone (%)</label>
              <input
                className="swld-input"
                type="number"
                min="0"
                max="100"
                value={form.milestone2Pct}
                onChange={(e) => setForm({ ...form, milestone2Pct: e.target.value })}
              />
            </div>

            <div className="swld-field swld-col-span-2">
              <label className="swld-label">Terms &amp; Conditions</label>
              <textarea
                className="swld-textarea"
                style={{ minHeight: 80 }}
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
              <span style={{ color: "var(--d-muted)" }}>Estimated Budget: </span>
              <strong style={{ color: "var(--d-heading)", fontSize: 16 }}>
                {formatINR(totals.grandTotal)}
              </strong>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" className="swld-btn swld-btn-primary" onClick={handleSave}>
                <Save size={14} /> {form.id ? "Update Quotation" : "Save Quotation"}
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
                <Mail size={14} /> Email PDF
              </button>
            </div>
          </div>
        </div>

        {/* Live Official Letterhead A4 Preview */}
        <div
          className="swld-doc-preview swld-print-area"
          ref={previewRef}
          style={{ borderRadius: 6, border: "1px solid #cbd5e1" }}
        >
          <QuotationA4Sheet q={form} settings={db.settings} />
        </div>
      </div>

      {/* Saved Quotations History */}
      <div className="swld-card">
        <div className="swld-card-head">
          <div className="swld-card-title">Saved Quotations</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <div className="swld-search-wrap" style={{ minWidth: 200 }}>
              <Search size={14} />
              <input
                className="swld-input"
                placeholder="Search ref #, client, project..."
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
              {QUOTE_STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>

        {filteredQuotes.length === 0 ? (
          <div style={{ padding: 28, textAlign: "center", color: "var(--d-subtle)", fontSize: 13 }}>
            {quotations.length === 0
              ? "No quotations saved yet. Add work items above and click Save Quotation."
              : "No quotations match your filter."}
          </div>
        ) : (
          <div className="swld-table-wrap">
            <table className="swld-table">
              <thead>
                <tr>
                  <th>Ref No</th>
                  <th>Client &amp; Project</th>
                  <th>Valid Until</th>
                  <th>Total Budget</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredQuotes.map((item) => {
                  const t = computeQuoteTotals(item);
                  return (
                    <tr key={item.id}>
                      <td style={{ fontFamily: "ui-monospace, monospace", fontWeight: 700, color: "var(--d-teal-text)", whiteSpace: "nowrap" }}>
                        {item.quoteNo}
                      </td>
                      <td>
                        <div style={{ fontWeight: 700, color: "var(--d-heading)" }}>{item.clientName}</div>
                        <div style={{ fontSize: 11.5, color: "var(--d-subtle)" }}>{item.projectTitle || "—"}</div>
                        {item.sentToEmail && (
                          <div style={{ fontSize: 11, color: "var(--d-teal-text)", marginTop: 2 }}>
                            Emailed to {item.sentToEmail}
                          </div>
                        )}
                      </td>
                      <td style={{ whiteSpace: "nowrap", fontSize: 12.5 }}>{formatDate(item.validUntil)}</td>
                      <td style={{ fontWeight: 700, whiteSpace: "nowrap" }}>{formatINR(t.grandTotal)}</td>
                      <td>
                        <span className={`swld-badge ${statusBadge(item.status)}`}>{item.status}</span>
                      </td>
                      <td>
                        <div className="swld-row-actions">
                          <button type="button" className="swld-btn swld-btn-ghost swld-btn-sm" onClick={() => setForm(item)}>
                            Open
                          </button>
                          <button
                            type="button"
                            className="swld-btn swld-btn-ghost swld-btn-sm"
                            onClick={() => openEmailModal(item)}
                            title="Email quotation PDF"
                          >
                            <Mail size={13} /> Email
                          </button>
                          {onConvertToInvoice && (
                            <button
                              type="button"
                              className="swld-btn swld-btn-primary swld-btn-sm"
                              onClick={() => onConvertToInvoice(item)}
                              title="Convert this quotation into an Invoice"
                            >
                              Invoice <ArrowRight size={12} />
                            </button>
                          )}
                          <button type="button" className="swld-btn swld-btn-danger swld-btn-sm" onClick={() => deleteQuote(item)}>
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

      {emailTarget && (
        <SendDocumentEmailModal
          docLabel="Quotation"
          refNo={emailTarget.quoteNo || "Proposal"}
          defaultEmail={emailTarget.clientEmail || ""}
          defaultName={emailTarget.contactPerson || emailTarget.clientName || ""}
          filename={`SmartWebLens-Quotation-${emailTarget.quoteNo || "Proposal"}.pdf`}
          sending={sendingEmail}
          onClose={() => setEmailTarget(null)}
          onSend={handleSendEmail}
        />
      )}

      {quoteToDelete && (
        <ConfirmDeleteModal
          title="Move Quotation to Trash?"
          itemLabel={`${quoteToDelete.quoteNo} — ${quoteToDelete.clientName}`}
          onConfirm={confirmDeleteQuote}
          onCancel={() => setQuoteToDelete(null)}
        />
      )}
    </div>
  );
}
