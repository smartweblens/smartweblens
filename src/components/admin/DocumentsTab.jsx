"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Award, Download, Eye, FileSignature, IdCard, Mail, RefreshCw, Save, Trash2, Upload, X } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import {
  COMPANY_DEPARTMENTS,
  compressImageToDataUrl,
  formatDate,
  formatDocRef,
  getInitials,
  inferDepartmentFromRole,
  normalizeDocRef,
  replaceDocRefYear,
  todayISO,
  uid,
  updateAdminDB,
} from "@/lib/admin-store";
import { downloadElementAsPdf, generateElementPdfBase64 } from "@/lib/pdf-export";
import SendDocumentEmailModal from "./SendDocumentEmailModal";
import {
  DEFAULT_EMPLOYEE_TASKS,
  DEFAULT_INTERN_TASKS,
  OfferLetterDocument,
  computeSalaryBreakdown,
  formatINR,
} from "./OfferLetterSheets";

// Real scannable QR code with embedded SmartWebLens logo (vector SVG for crisp PDF/print)
function MiniQr({ value, size = 90 }) {
  const logoWidth = Math.round(size * 0.4);
  const logoHeight = Math.round(logoWidth * 0.44);
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 6,
        border: "1px solid #cbd5e1",
        borderRadius: 10,
        background: "#ffffff",
        boxShadow: "0 2px 8px rgba(7, 91, 98, 0.08)",
      }}
      title="Scan to verify"
    >
      <QRCodeSVG
        value={value || "https://www.smartweblens.in"}
        size={size}
        level="H"
        bgColor="#ffffff"
        fgColor="#075b62"
        includeMargin={false}
        imageSettings={{
          src: "/swl2.PNG?v=3",
          x: undefined,
          y: undefined,
          height: logoHeight,
          width: logoWidth,
          excavate: true,
        }}
      />
    </div>
  );
}

// Render date as ordinal e.g. "18th November, 2026"
function OrdinalDate({ iso }) {
  if (!iso) return "";
  const d = new Date(`${String(iso).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  const day = d.getDate();
  const suffix =
    day % 10 === 1 && day !== 11
      ? "st"
      : day % 10 === 2 && day !== 12
      ? "nd"
      : day % 10 === 3 && day !== 13
      ? "rd"
      : "th";
  const month = d.toLocaleDateString("en-IN", { month: "long" });
  const year = d.getFullYear();
  return (
    <>
      {day}
      <sup style={{ fontSize: "0.7em" }}>{suffix}</sup> {month}, {year}
    </>
  );
}

const DEFAULT_OFFER_TASKS = [
  "Developing and maintaining cross-platform applications using modern frameworks.",
  "Building responsive UI components and integrating REST APIs and third-party packages.",
  "Collaborating with senior developers to debug, test, and optimize performance.",
  "Participating in code reviews and following best practices for clean, maintainable code.",
  "Working with local storage and cloud databases (such as Supabase/Firebase) to manage application data.",
].join("\n");

const CERT_W = 1122;
const CERT_H = 793;

// Renders the certificate at its exact A4 landscape PDF canvas (1122x793) and
// scales it cleanly to fit any preview container so preview === downloaded PDF.
function ScaledCertFrame({ children }) {
  const outerRef = useRef(null);
  const [scale, setScale] = useState(0.55);

  useEffect(() => {
    const el = outerRef.current;
    if (!el) return;
    const raf = requestAnimationFrame(() => {
      const w = el.clientWidth;
      if (w > 0) setScale(Math.min(1, w / CERT_W));
    });
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect?.width || el.clientWidth;
      if (w > 0) setScale(Math.min(1, w / CERT_W));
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
      className="swld-cert-scale-outer"
      style={{
        position: "relative",
        width: "100%",
        height: Math.round(CERT_H * scale),
        overflow: "hidden",
        background: "#ffffff",
      }}
    >
      <div
        className="swld-cert-scale-inner"
        style={{
          width: CERT_W,
          height: CERT_H,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
        }}
      >
        {children}
      </div>
    </div>
  );
}

// Reusable branded document preview (Certificate / Offer Letter / ID Card)
function DocumentPreviewSheet({ docType, form, settings }) {
  const s = settings || {};
  const displayRef = normalizeDocRef(form.refId, docType, form.issueDate);

  if (docType === "certificate") {
    return (
      <ScaledCertFrame>
      <div className="swld-cert-sheet">
        {/* Official Uploaded Gold Border Image */}
        <img
          src="/cert-border.png?v=2"
          alt=""
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "fill",
            pointerEvents: "none",
            userSelect: "none",
            zIndex: 0,
            mixBlendMode: "multiply",
          }}
        />

        {/* Centered Subtle SWL Watermark */}
        <img
          src="/swl2.PNG?v=3"
          alt=""
          aria-hidden="true"
          style={{
            position: "absolute",
            top: "52%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            width: "54%",
            maxWidth: 500,
            opacity: 0.075,
            pointerEvents: "none",
            userSelect: "none",
            zIndex: 0,
            mixBlendMode: "multiply",
          }}
        />

        {/* Top-left Ref No */}
        <div
          style={{
            position: "absolute",
            top: 30,
            left: 38,
            fontSize: 12.5,
            color: "#1e293b",
            fontFamily: "ui-monospace, monospace",
            fontWeight: 700,
            zIndex: 2,
          }}
        >
          Ref No: {displayRef}
        </div>

        {/* Center Main Body */}
        <div
          style={{
            position: "relative",
            zIndex: 1,
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            alignItems: "center",
            paddingTop: 10,
          }}
        >
          <img
            src="/swl2.PNG?v=3"
            alt={s.companyName}
            style={{
              height: 108,
              width: "auto",
              objectFit: "contain",
              margin: "2px auto 10px",
              display: "block",
              mixBlendMode: "multiply",
            }}
          />
          <div
            style={{
              fontSize: 12.5,
              fontWeight: 800,
              letterSpacing: "0.24em",
              textTransform: "uppercase",
              color: "#0d5257",
            }}
          >
            {s.companyName} · {s.website}
          </div>

          <h2
            style={{
              fontFamily: "'Playfair Display', Georgia, 'Times New Roman', serif",
              fontSize: 38,
              fontWeight: 700,
              color: "#083b3e",
              margin: "12px 0 8px",
              letterSpacing: "0.01em",
              lineHeight: 1.15,
            }}
          >
            {form.certKind}
          </h2>

          {/* Ornate Gold Diamond Divider */}
          <svg width="340" height="18" viewBox="0 0 340 18" aria-hidden="true" style={{ marginBottom: 14 }}>
            <line x1="0" y1="9" x2="148" y2="9" stroke="#c89b3c" strokeWidth="1.2" />
            <line x1="192" y1="9" x2="340" y2="9" stroke="#c89b3c" strokeWidth="1.2" />
            <polygon points="170,2 179,9 170,16 161,9" fill="none" stroke="#b88c3a" strokeWidth="1.4" />
            <polygon points="154,5.5 160,9 154,12.5 148,9" fill="none" stroke="#c89b3c" strokeWidth="1.1" />
            <polygon points="186,5.5 192,9 186,12.5 180,9" fill="none" stroke="#c89b3c" strokeWidth="1.1" />
            <circle cx="170" cy="9" r="2" fill="#c89b3c" />
          </svg>

          <p
            style={{
              fontSize: 15.5,
              fontStyle: "italic",
              color: "#334155",
              marginBottom: 8,
              fontFamily: "Georgia, serif",
            }}
          >
            This is proudly presented to
          </p>

          <div
            style={{
              fontSize: 38,
              fontWeight: 800,
              color: "#0f172a",
              padding: "0 28px 4px",
              letterSpacing: "-0.01em",
              lineHeight: 1.15,
            }}
          >
            {form.name || "Recipient Name"}
          </div>

          {/* Teal Ornamental Diamond Underline */}
          <svg width="260" height="12" viewBox="0 0 260 12" aria-hidden="true" style={{ marginBottom: 16 }}>
            <line x1="12" y1="6" x2="248" y2="6" stroke="#0d5257" strokeWidth="1.4" />
            <polygon points="7,2.5 13,6 7,9.5 1,6" fill="none" stroke="#0d5257" strokeWidth="1.2" />
            <polygon points="253,2.5 259,6 253,9.5 247,6" fill="none" stroke="#0d5257" strokeWidth="1.2" />
          </svg>

          <p
            style={{
              fontSize: 15.5,
              color: "#1e293b",
              maxWidth: 740,
              margin: "0 auto 12px",
              lineHeight: 1.72,
            }}
          >
            for successfully completing <strong>{form.designation}</strong> ({form.department}) over{" "}
            <strong>{form.duration}</strong>. {form.summary}
          </p>

          {form.empCode && (
            <div style={{ fontSize: 13.5, color: "#334155", marginTop: 4, fontFamily: "ui-monospace, monospace" }}>
              ID Code: <strong>{form.empCode}</strong>
            </div>
          )}
        </div>

        {/* Bottom Footer Row: QR | Date of Issue | Centered Director Signature */}
        <div
          style={{
            position: "relative",
            zIndex: 1,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            gap: 20,
            marginTop: 18,
            paddingTop: 18,
            borderTop: "1px dashed #d6cfc0",
          }}
        >
          <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "flex-start" }}>
            <MiniQr
              size={88}
              value={[
                `${s.companyName || "SmartWebLens"} Verified Certificate`,
                `Ref: ${displayRef}`,
                `Name: ${form.name || "Recipient"}`,
                form.empCode ? `ID: ${form.empCode}` : null,
                `Role: ${form.designation || ""}`,
                `Issued: ${formatDate(form.issueDate)}`,
                `https://${String(s.website || "www.smartweblens.in").replace(/^https?:\/\//, "")}`,
              ]
                .filter(Boolean)
                .join("\n")}
            />
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "flex-end",
              textAlign: "center",
              width: 185,
            }}
          >
            <div
              style={{
                width: "100%",
                minHeight: 54,
                display: "flex",
                alignItems: "flex-end",
                justifyContent: "center",
                marginBottom: 4,
              }}
            >
              <div style={{ fontSize: 14.5, fontWeight: 700, color: "#102033", paddingBottom: 4 }}>
                {formatDate(form.issueDate)}
              </div>
            </div>
            <div style={{ width: "100%", borderTop: "1.5px solid #475569", margin: "0 0 7px" }} />
            <div style={{ minHeight: 38, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-start" }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: "#334155", letterSpacing: "0.02em", lineHeight: 1.25 }}>
                Date of Issue
              </div>
            </div>
          </div>

          {/* Strictly Centered Signature Above Line */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "flex-end",
              textAlign: "center",
              width: 220,
            }}
          >
            <div
              style={{
                width: "100%",
                minHeight: 54,
                display: "flex",
                alignItems: "flex-end",
                justifyContent: "center",
                marginBottom: 4,
              }}
            >
              {s.signatorySignature ? (
                <img
                  src={s.signatorySignature}
                  alt={s.signatoryName || "Director Signature"}
                  className="swld-sig-img"
                  style={{
                    maxHeight: 54,
                    maxWidth: 185,
                    margin: "0 auto",
                    display: "block",
                    objectFit: "contain",
                    objectPosition: "center bottom",
                    mixBlendMode: "multiply",
                  }}
                />
              ) : (
                <div style={{ fontFamily: "Georgia, serif", fontStyle: "italic", fontSize: 22, color: "#0b245b", fontWeight: 700, lineHeight: 1.1 }}>
                  {s.signatoryName || s.companyName}
                </div>
              )}
            </div>
            <div style={{ width: "100%", borderTop: "1.5px solid #475569", margin: "0 0 7px" }} />
            <div style={{ minHeight: 38, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-start" }}>
              <div style={{ fontSize: 13.5, fontWeight: 800, color: "#0f172a", letterSpacing: "0.04em", textTransform: "uppercase", lineHeight: 1.25 }}>
                {s.signatoryName || "DIRECTOR"}
              </div>
              <div style={{ fontSize: 12, color: "#475569", marginTop: 2, lineHeight: 1.3 }}>
                {String(s.signatoryTitle || "Director").toLowerCase().includes(String(s.companyName || "SmartWebLens").toLowerCase())
                  ? s.signatoryTitle
                  : `${s.signatoryTitle || "Director"}, ${s.companyName || "SmartWebLens"}`}
              </div>
            </div>
          </div>
        </div>
      </div>
      </ScaledCertFrame>
    );
  }

  if (docType === "offer") {
    return (
      <OfferLetterDocument
        form={form}
        settings={s}
        displayRef={displayRef}
      />
    );
  }

  return (
    <div className="swld-id-grid">
      {/* Front */}
      <div className="swld-id-card">
        <div className="swld-id-top">
          <div style={{ background: "#fff", display: "inline-block", padding: "4px 10px", borderRadius: 9999, marginBottom: 6 }}>
            <img src="/swl2.PNG?v=3" alt={s.companyName} style={{ height: 22 }} />
          </div>
          <div style={{ fontSize: 10, letterSpacing: "0.14em", textTransform: "uppercase", opacity: 0.9 }}>
            {form.roleType === "Intern" ? "Intern Identity Card" : "Employee Identity Card"}
          </div>
        </div>
        <div className="swld-id-avatar-lg">
          {form.photo ? (
            <img src={form.photo} alt={form.name || "Photo"} />
          ) : (
            getInitials(form.name || "SWL")
          )}
        </div>
        <div style={{ textAlign: "center", padding: "0 16px 16px", flex: 1 }}>
          <div style={{ fontSize: 18, fontWeight: 800, color: "#102033" }}>
            {form.name || "Full Name"}
          </div>
          <div style={{ fontSize: 12, fontWeight: 700, color: "#009f91", marginBottom: 14 }}>
            {form.designation}
          </div>
          <div style={{ textAlign: "left", fontSize: 11.5, display: "flex", flexDirection: "column", gap: 6, borderTop: "1px solid #e2e8f0", paddingTop: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
              <span style={{ color: "#64748b", flexShrink: 0 }}>ID No:</span>
              <strong style={{ fontFamily: "ui-monospace, monospace", textAlign: "right" }}>{form.empCode}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
              <span style={{ color: "#64748b", flexShrink: 0 }}>Dept:</span>
              <strong style={{ textAlign: "right" }}>
                {form.department && form.department !== form.designation
                  ? form.department
                  : inferDepartmentFromRole(form.designation || form.department)}
              </strong>
            </div>
            {form.dob && (
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
                <span style={{ color: "#64748b", flexShrink: 0 }}>DOB:</span>
                <strong style={{ textAlign: "right" }}>{formatDate(form.dob)}</strong>
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
              <span style={{ color: "#64748b", flexShrink: 0 }}>Blood Group:</span>
              <strong style={{ color: "#dc2626", textAlign: "right" }}>{form.bloodGroup}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
              <span style={{ color: "#64748b", flexShrink: 0 }}>Valid Thru:</span>
              <strong style={{ textAlign: "right" }}>{form.validThru}</strong>
            </div>
          </div>
        </div>
        <div style={{ background: "#075b62", color: "#fff", textAlign: "center", fontSize: 10.5, padding: 8, fontWeight: 600 }}>
          {s.website}
        </div>
      </div>

      {/* Back */}
      <div className="swld-id-card" style={{ padding: 20, justifyContent: "space-between", textAlign: "center" }}>
        <div>
          <div style={{ fontSize: 12, fontWeight: 800, color: "#075b62", letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 12 }}>
            Terms &amp; Emergency Info
          </div>
          <p style={{ fontSize: 11, color: "#536174", lineHeight: 1.6, marginBottom: 14 }}>
            This card is the property of <strong>{s.companyName}</strong>. Please return if found. Unauthorized use is strictly prohibited.
          </p>
          <div style={{ fontSize: 11.5, textAlign: "left", background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 10, padding: 10, marginBottom: 14 }}>
            <div style={{ marginBottom: 4 }}><strong>Phone:</strong> {form.phone || s.phone}</div>
            <div style={{ marginBottom: 4 }}><strong>Email:</strong> {form.email || s.email}</div>
            <div><strong>Office:</strong> {s.address}</div>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
          <MiniQr
            size={88}
            value={[
              `${s.companyName || "SmartWebLens"} Verified ID Card`,
              `ID: ${form.empCode || ""}`,
              `Name: ${form.name || "Full Name"}`,
              `Role: ${form.designation || ""}`,
              `Dept: ${form.department || ""}`,
              `Blood: ${form.bloodGroup || ""}`,
              `Ref: ${displayRef}`,
              `https://${String(s.website || "www.smartweblens.in").replace(/^https?:\/\//, "")}`,
            ]
              .filter(Boolean)
              .join("\n")}
          />
          <div style={{ fontSize: 10, fontFamily: "ui-monospace, monospace", color: "#475569", fontWeight: 700 }}>
            Ref: {displayRef}
          </div>
          {s.signatorySignature && (
            <img
              src={s.signatorySignature}
              alt={s.signatoryName || "Director Signature"}
              className="swld-sig-img"
              style={{ maxHeight: 30, margin: "4px auto 0" }}
            />
          )}
          <div style={{ marginTop: 4, fontSize: 11, color: "#075b62", fontWeight: 700, borderTop: "1px solid #cbd5e1", width: "100%", paddingTop: 6 }}>
            {s.signatoryName}
          </div>
        </div>
      </div>
    </div>
  );
}

// Compute next sequential ref number for a given document type & year
const getNextDocRef = (docs, docType, dateStr) => {
  const existing = (docs || []).filter((d) => d.type === docType);
  const maxNum = existing.reduce((max, d) => {
    const m = String(d.refId || "").match(/(\d+)$/);
    const n = m ? Number(m[1]) : 0;
    return n > max ? n : max;
  }, 0);
  return formatDocRef(docType, dateStr, maxNum + 1);
};

// Strictly Read-Only Personal Documents View for Employees & Interns (without generate permission)
export function MyDocumentsView({ db, session }) {
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const myPreviewRef = useRef(null);

  const myDocs = useMemo(() => {
    const all = db.documents || [];
    const ownEmail = String(session?.email || "").toLowerCase();
    const ownName = String(session?.name || "").toLowerCase();
    return all.filter((d) => {
      if (d.recipientId && d.recipientId === session?.id) return true;
      if (ownEmail && String(d.email || "").toLowerCase() === ownEmail) return true;
      if (ownName && String(d.name || "").toLowerCase() === ownName) return true;
      return false;
    });
  }, [db.documents, session]);

  const docMeta = [
    { type: "certificate", label: "Certificate", icon: Award, desc: "Completion / appreciation certificate issued by Admin." },
    { type: "offer", label: "Offer Letter", icon: FileSignature, desc: "Official employment / internship offer letter." },
    { type: "idcard", label: "ID Card", icon: IdCard, desc: "Your SmartWebLens digital identity card." },
  ];

  const runPdfDownload = async (doc) => {
    const cleanRef = normalizeDocRef(doc.refId, doc.type, doc.issueDate);
    const kind =
      doc.type === "idcard"
        ? "IDCard"
        : doc.type === "offer"
        ? "OfferLetter"
        : "Certificate";
    const orientation = doc.type === "offer" ? "portrait" : "landscape";
    setDownloading(true);
    try {
      await downloadElementAsPdf(myPreviewRef.current, {
        filename: `SmartWebLens-${kind}-${cleanRef}.pdf`,
        orientation,
        marginMm: doc.type === "certificate" || doc.type === "offer" ? 0 : 8,
        captureWidth: doc.type === "certificate" ? 1122 : null,
        captureHeight: doc.type === "certificate" ? 793 : null,
      });
    } finally {
      setDownloading(false);
    }
  };

  const handleDownload = (doc) => {
    if (selectedDoc && selectedDoc.id === doc.id && myPreviewRef.current) {
      runPdfDownload(doc);
      return;
    }
    setSelectedDoc(doc);
    setTimeout(() => runPdfDownload(doc), 240);
  };

  return (
    <div>
      <div className="swld-card" style={{ marginBottom: 18 }}>
        <div className="swld-card-head" style={{ marginBottom: 4 }}>
          <div>
            <div className="swld-card-title">My Documents</div>
            <div className="swld-card-sub">
              Once an Admin generates your Certificate, Offer Letter, or ID Card, it will appear here for download.
            </div>
          </div>
          <span className="swld-badge swld-badge-teal">{myDocs.length} Issued</span>
        </div>
      </div>

      <div className="swld-grid-3" style={{ marginBottom: 20 }}>
        {docMeta.map((m) => {
          const Icon = m.icon;
          const matching = myDocs.filter((d) => d.type === m.type);
          const latest = matching[0];
          return (
            <div key={m.type} className="swld-card" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 14 }}>
              <div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                  <div className="swld-kpi-icon">
                    <Icon size={20} />
                  </div>
                  <span className={`swld-badge ${latest ? "swld-badge-success" : "swld-badge-neutral"}`}>
                    {latest ? "Issued" : "Pending"}
                  </span>
                </div>
                <div style={{ fontFamily: "var(--font-head)", fontSize: 16, fontWeight: 800, color: "var(--d-heading)", marginBottom: 4 }}>
                  {m.label}
                </div>
                <div style={{ fontSize: 12.5, color: "var(--d-muted)", lineHeight: 1.5 }}>
                  {latest
                    ? `Ref: ${normalizeDocRef(latest.refId, latest.type, latest.issueDate)} · Issued ${formatDate(latest.issueDate)}`
                    : "Not generated by Admin yet."}
                </div>
              </div>

              {latest && (
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    className="swld-btn swld-btn-ghost swld-btn-sm"
                    style={{ flex: 1 }}
                    onClick={() => setSelectedDoc(latest)}
                  >
                    <Eye size={13} /> Preview
                  </button>
                  <button
                    type="button"
                    className="swld-btn swld-btn-primary swld-btn-sm"
                    style={{ flex: 1 }}
                    onClick={() => handleDownload(latest)}
                  >
                    <Download size={13} /> Download PDF
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {myDocs.length > 0 && (
        <div className="swld-card">
          <div className="swld-card-head">
            <div className="swld-card-title">All Issued Documents</div>
          </div>
          <div className="swld-table-wrap">
            <table className="swld-table">
              <thead>
                <tr>
                  <th>Ref No</th>
                  <th>Document Type</th>
                  <th>Role / Track</th>
                  <th>Issued Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {myDocs.map((doc) => (
                  <tr key={doc.id}>
                    <td style={{ fontFamily: "ui-monospace, monospace", fontSize: 12, fontWeight: 700, color: "var(--d-teal-text)" }}>
                      {normalizeDocRef(doc.refId, doc.type, doc.issueDate)}
                    </td>
                    <td>
                      <span className="swld-badge swld-badge-teal" style={{ textTransform: "capitalize" }}>
                        {doc.type === "idcard"
                          ? "ID Card"
                          : doc.type === "offer"
                          ? doc.roleType === "Employee"
                            ? "Employee Offer (3p)"
                            : "Intern Offer (2p)"
                          : "Certificate"}
                      </span>
                    </td>
                    <td>{doc.designation}</td>
                    <td>{formatDate(doc.issueDate)}</td>
                    <td>
                      <div className="swld-row-actions">
                        <button type="button" className="swld-btn swld-btn-ghost swld-btn-sm" onClick={() => setSelectedDoc(doc)}>
                          <Eye size={13} /> Preview
                        </button>
                        <button type="button" className="swld-btn swld-btn-primary swld-btn-sm" onClick={() => handleDownload(doc)}>
                          <Download size={13} /> Download
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selectedDoc && (
        <div className="swld-modal-backdrop" onClick={() => setSelectedDoc(null)}>
          <div className="swld-modal" style={{ maxWidth: 960 }} onClick={(e) => e.stopPropagation()}>
            <div className="swld-modal-head">
              <div className="swld-modal-title" style={{ textTransform: "capitalize" }}>
                {selectedDoc.type === "idcard" ? "ID Card" : selectedDoc.type === "offer" ? "Offer Letter" : "Certificate"} —{" "}
                {normalizeDocRef(selectedDoc.refId, selectedDoc.type, selectedDoc.issueDate)}
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  disabled={downloading}
                  className="swld-btn swld-btn-primary swld-btn-sm"
                  onClick={() => runPdfDownload(selectedDoc)}
                >
                  <Download size={14} /> {downloading ? "Generating PDF..." : "Download PDF"}
                </button>
                <button type="button" className="swld-icon-btn" onClick={() => setSelectedDoc(null)}>
                  <X size={16} />
                </button>
              </div>
            </div>
            <div className="swld-doc-preview swld-print-area" ref={myPreviewRef}>
              <DocumentPreviewSheet docType={selectedDoc.type} form={selectedDoc} settings={db.settings} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Full Document Generator (Admin + users explicitly granted "documents" permission)
export default function DocumentsTab({ db, session, notify, initialDoc }) {
  const canGenerate =
    session?.userType === "admin" ||
    (Array.isArray(session?.permissions) && session.permissions.includes("documents"));

  const [docType, setDocType] = useState(initialDoc?.type || "certificate");
  const [downloading, setDownloading] = useState(false);
  const [emailTarget, setEmailTarget] = useState(null);
  const [sendingEmail, setSendingEmail] = useState(false);
  const previewRef = useRef(null);
  const initialPerson = initialDoc?.person;
  const initialDate = todayISO();

  const [form, setForm] = useState(() => ({
    recipientId: initialPerson?.id || "",
    photo: initialPerson?.photo || "",
    refId: getNextDocRef(db.documents, initialDoc?.type || "certificate", initialDate),
    name: initialPerson?.name || "",
    email: initialPerson?.email || "",
    phone: initialPerson?.phone || "",
    roleType: initialDoc?.roleType || "Intern",
    designation:
      initialPerson?.designation || initialPerson?.track || "Web Development Intern",
    department: initialPerson?.department || initialPerson?.track || "Engineering",
    college: initialPerson?.college || "",
    duration: initialPerson?.startDate
      ? `${formatDate(initialPerson.startDate)} – ${initialPerson.endDate ? formatDate(initialPerson.endDate) : "Present"}`
      : "3 Months",
    compensation:
      initialPerson?.salary || initialPerson?.stipend
        ? `₹${Number(initialPerson.salary || initialPerson.stipend).toLocaleString("en-IN")} / month`
        : "₹8,000 / month",
    certKind: "Certificate of Internship Completion",
    joinDate: initialPerson?.startDate || initialPerson?.joinDate || initialDate,
    issueDate: initialDate,
    validThru: "Dec 2027",
    workMode: "Onsite · Patna, Bihar",
    hoursPerWeek: initialDoc?.roleType === "Employee"
      ? "Monday – Saturday, 10:00 AM – 6:30 PM IST (45 hrs/week)"
      : "30 hours per week",
    noticePeriod: initialDoc?.roleType === "Employee" ? "30 Days" : "7 days",
    probationNotice: "15 Days",
    probationPeriod: "3 Months",
    employmentType: "Full-Time (Permanent)",
    reportingManager: "Director / Engineering Lead",
    annualLeaves: "12 Paid Leaves / year + Declared Public Holidays",
    offerValidUntil: "",
    endDate: initialPerson?.endDate || "",
    candidateAddress: initialPerson?.address || "",
    stipendType: initialPerson?.stipend && Number(initialPerson.stipend) === 0 ? "Unpaid" : "Paid",
    ppoEligible: true,
    monthlySalary: initialPerson?.salary ? String(initialPerson.salary) : "25000",
    basicSalary: "",
    hraAmount: "",
    specialAllowance: "",
    employerPf: "",
    monthlyBonus: "",
    bonusNote: "",
    skillArea: initialPerson?.track || initialPerson?.department || "web & mobile app development",
    offerTasks:
      initialDoc?.roleType === "Employee" ? DEFAULT_EMPLOYEE_TASKS : DEFAULT_INTERN_TASKS,
    bloodGroup: initialPerson?.bloodGroup || "O+",
    dob: initialPerson?.dob || "",
    empCode: initialPerson?.internCode || initialPerson?.empCode || "SWL/INT/2026/260",
    summary:
      "Demonstrated strong technical ownership, punctual delivery, and collaborative problem-solving across live client web and mobile application projects.",
  }));

  // Hard fallback guard: unauthorized users only ever see MyDocumentsView
  if (!canGenerate) {
    return <MyDocumentsView db={db} session={session} />;
  }

  const allPeople = [
    ...(db.employees || []).map((e) => ({ ...e, _kind: "Employee" })),
    ...(db.interns || []).map((i) => ({ ...i, _kind: "Intern" })),
  ];

  const loadPerson = (personId) => {
    const p = allPeople.find((x) => x.id === personId);
    if (!p) return;
    const isEmp = p._kind === "Employee";
    setForm((prev) => ({
      ...prev,
      recipientId: p.id,
      photo: p.photo || "",
      name: p.name,
      email: p.email || "",
      phone: p.phone || "",
      roleType: p._kind,
      designation: p.designation || p.track || "",
      department: p.department || inferDepartmentFromRole(p.track || p.designation),
      college: p.college || "",
      candidateAddress: p.address || prev.candidateAddress || "",
      empCode: p.empCode || p.internCode || prev.empCode,
      bloodGroup: p.bloodGroup || "O+",
      dob: p.dob || "",
      compensation: isEmp
        ? `₹${Number(p.salary || 0).toLocaleString("en-IN")} / month`
        : Number(p.stipend || 0) > 0
        ? `₹${Number(p.stipend).toLocaleString("en-IN")} / month`
        : "Unpaid",
      monthlySalary: isEmp ? String(p.salary || 0) : prev.monthlySalary,
      basicSalary: "",
      hraAmount: "",
      specialAllowance: "",
      stipendType: !isEmp && !(Number(p.stipend || 0) > 0) ? "Unpaid" : "Paid",
      joinDate: p.joinDate || p.startDate || todayISO(),
      endDate: !isEmp ? p.endDate || "" : "",
      hoursPerWeek: isEmp
        ? "Monday – Saturday, 10:00 AM – 6:30 PM IST (45 hrs/week)"
        : "30 hours per week",
      noticePeriod: isEmp ? "30 Days" : "7 days",
      offerTasks: isEmp ? DEFAULT_EMPLOYEE_TASKS : DEFAULT_INTERN_TASKS,
      duration:
        p._kind === "Intern" && p.startDate
          ? `${formatDate(p.startDate)} – ${p.endDate ? formatDate(p.endDate) : "Present"}`
          : "Full Time",
    }));
  };

  const switchType = (type) => {
    setDocType(type);
    setForm((prev) => ({
      ...prev,
      refId: getNextDocRef(db.documents, type, prev.issueDate),
    }));
  };

  const handleSave = () => {
    if (!form.name.trim()) {
      notify("Please enter recipient name first");
      return;
    }
    const cleanRef = normalizeDocRef(form.refId, docType, form.issueDate);
    const newDoc = {
      id: uid("doc"),
      type: docType,
      ...form,
      refId: cleanRef,
      issuedBy: session?.name || "Super Admin",
      createdAt: new Date().toISOString(),
    };
    const nextDocsList = [newDoc, ...(db.documents || [])];

    updateAdminDB(
      (prev) => {
        const nextState = {
          ...prev,
          documents: [newDoc, ...(prev.documents || [])],
        };
        // Sync uploaded ID card photo back onto the linked employee/intern profile
        if (docType === "idcard" && form.recipientId && form.photo) {
          nextState.employees = (prev.employees || []).map((e) =>
            e.id === form.recipientId ? { ...e, photo: form.photo } : e
          );
          nextState.interns = (prev.interns || []).map((i) =>
            i.id === form.recipientId ? { ...i, photo: form.photo } : i
          );
        }
        return nextState;
      },
      {
        actor: session?.name,
        type: "Document",
        message: `Generated ${docType} (${cleanRef}) for ${form.name}.`,
      }
    );
    // Auto-advance Reference No for next generated document
    setForm((prev) => ({
      ...prev,
      refId: getNextDocRef(nextDocsList, docType, prev.issueDate),
    }));
    notify(`${docType === "idcard" ? "ID Card" : docType === "offer" ? "Offer Letter" : "Certificate"} (${cleanRef}) saved & visible to recipient!`);
  };

  const handlePrint = async () => {
    const cleanRef = normalizeDocRef(form.refId, docType, form.issueDate);
    const kind =
      docType === "idcard"
        ? "IDCard"
        : docType === "offer"
        ? "OfferLetter"
        : "Certificate";
    const orientation = docType === "offer" ? "portrait" : "landscape";
    setDownloading(true);
    try {
      const savedName = await downloadElementAsPdf(previewRef.current, {
        filename: `SmartWebLens-${kind}-${cleanRef}.pdf`,
        orientation,
        marginMm: docType === "certificate" || docType === "offer" ? 0 : 8,
        captureWidth: docType === "certificate" ? 1122 : null,
        captureHeight: docType === "certificate" ? 793 : null,
      });
      notify(`Downloaded ${savedName}`);
    } catch (err) {
      notify(err?.message || "Failed to generate PDF");
    } finally {
      setDownloading(false);
    }
  };

  const removeDoc = (id) => {
    updateAdminDB((prev) => ({
      ...prev,
      documents: (prev.documents || []).filter((d) => d.id !== id),
    }));
    notify("Document record removed");
  };

  const openDocEmailModal = (target, targetType) => {
    if (targetType !== "certificate" && targetType !== "offer") return;
    if (target.id) {
      setDocType(targetType);
      setForm((prev) => ({
        ...prev,
        ...target,
        refId: normalizeDocRef(target.refId, targetType, target.issueDate),
      }));
    }
    setEmailTarget({ ...target, _docType: targetType });
  };

  const handleSendDocEmail = async ({ to, recipientName, message }) => {
    if (!previewRef.current || !emailTarget) return;
    const activeType = emailTarget._docType || docType;
    const cleanRef = normalizeDocRef(emailTarget.refId, activeType, emailTarget.issueDate);
    const kind = activeType === "offer" ? "OfferLetter" : "Certificate";
    const orientation = activeType === "offer" ? "portrait" : "landscape";

    setSendingEmail(true);
    try {
      const { base64, filename } = await generateElementPdfBase64(previewRef.current, {
        filename: `SmartWebLens-${kind}-${cleanRef}.pdf`,
        orientation,
        marginMm: activeType === "certificate" || activeType === "offer" ? 0 : 3,
        captureWidth: activeType === "certificate" ? 1122 : null,
        captureHeight: activeType === "certificate" ? 793 : null,
      });

      const res = await fetch("/api/admin/send-document-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          docType: activeType,
          docId: emailTarget.id || "",
          to,
          recipientName,
          refNo: cleanRef,
          title: emailTarget.certKind || "Certificate of Completion",
          designation: emailTarget.designation || "",
          duration: emailTarget.duration || "",
          joinDate: emailTarget.joinDate ? formatDate(emailTarget.joinDate) : "",
          issueDate: emailTarget.issueDate ? formatDate(emailTarget.issueDate) : "",
          compensation: emailTarget.compensation || "",
          message,
          pdfBase64: base64,
          filename,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || "Failed to send document email.");
      }

      if (emailTarget.id) {
        const sentAt = data.sentAt || new Date().toISOString();
        updateAdminDB((prev) => ({
          ...prev,
          documents: (prev.documents || []).map((d) =>
            d.id === emailTarget.id ? { ...d, sentToEmail: to, sentAt } : d
          ),
        }));
      }

      setEmailTarget(null);
      notify(`${activeType === "offer" ? "Offer Letter" : "Certificate"} emailed to ${to}`);
    } catch (err) {
      notify(err?.message || "Failed to send document email.");
    } finally {
      setSendingEmail(false);
    }
  };

  return (
    <div>
      {/* Selector tabs */}
      <div className="swld-card" style={{ marginBottom: 18 }}>
        <div className="swld-toolbar" style={{ marginBottom: 0 }}>
          <div className="swld-tabs">
            <button
              type="button"
              className={`swld-tab ${docType === "certificate" ? "active" : ""}`}
              onClick={() => switchType("certificate")}
            >
              <Award size={14} style={{ display: "inline", marginRight: 6 }} />
              Certificate Generator
            </button>
            <button
              type="button"
              className={`swld-tab ${docType === "offer" ? "active" : ""}`}
              onClick={() => switchType("offer")}
            >
              <FileSignature size={14} style={{ display: "inline", marginRight: 6 }} />
              Offer Letter Generator
            </button>
            <button
              type="button"
              className={`swld-tab ${docType === "idcard" ? "active" : ""}`}
              onClick={() => switchType("idcard")}
            >
              <IdCard size={14} style={{ display: "inline", marginRight: 6 }} />
              ID Card Generator
            </button>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="swld-btn swld-btn-ghost swld-btn-sm" onClick={handleSave}>
              <Save size={14} /> Save &amp; Issue
            </button>
            {(docType === "certificate" || docType === "offer") && (
              <button
                type="button"
                className="swld-btn swld-btn-ghost swld-btn-sm"
                onClick={() => openDocEmailModal(form, docType)}
              >
                <Mail size={14} /> Email PDF
              </button>
            )}
            <button
              type="button"
              disabled={downloading}
              className="swld-btn swld-btn-primary swld-btn-sm"
              onClick={handlePrint}
            >
              <Download size={14} /> {downloading ? "Generating PDF..." : "Download PDF"}
            </button>
          </div>
        </div>
      </div>

      {/* Form + Live Preview */}
      <div className="swld-grid-split" style={{ marginBottom: 20 }}>
        <div className="swld-card">
          <div className="swld-card-head">
            <div className="swld-card-title">Document Details</div>
            <select
              className="swld-select"
              style={{ width: "auto", minWidth: 190 }}
              defaultValue=""
              onChange={(e) => loadPerson(e.target.value)}
            >
              <option value="">Auto-fill from Staff / Intern...</option>
              {allPeople.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p._kind})
                </option>
              ))}
            </select>
          </div>

          <div className="swld-form-grid">
            <div className="swld-field">
              <label className="swld-label">Recipient Full Name *</label>
              <input
                className="swld-input"
                placeholder="e.g. Vivek"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="swld-field">
              <label className="swld-label">Reference No (SWL/TYPE/YEAR/NO)</label>
              <div style={{ display: "flex", gap: 6 }}>
                <input
                  className="swld-input"
                  value={form.refId}
                  onChange={(e) => setForm({ ...form, refId: e.target.value })}
                  style={{ fontFamily: "ui-monospace, monospace" }}
                />
                <button
                  type="button"
                  className="swld-btn swld-btn-ghost swld-btn-sm"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      refId: getNextDocRef(db.documents, docType, prev.issueDate),
                    }))
                  }
                  title="Generate next reference number"
                >
                  <RefreshCw size={14} />
                </button>
              </div>
            </div>
            <div className="swld-field">
              <label className="swld-label">Role / Track / Designation</label>
              <input
                className="swld-input"
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
              />
            </div>
            <div className="swld-field">
              <label className="swld-label">Department</label>
              <input
                className="swld-input"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
              />
            </div>

            {docType === "certificate" && (
              <>
                <div className="swld-field swld-col-span-2">
                  <label className="swld-label">Certificate Title</label>
                  <select
                    className="swld-select"
                    value={form.certKind}
                    onChange={(e) => setForm({ ...form, certKind: e.target.value })}
                  >
                    <option>Certificate of Internship Completion</option>
                    <option>Certificate of Excellence</option>
                    <option>Certificate of Training</option>
                    <option>Letter of Appreciation</option>
                  </select>
                </div>
                <div className="swld-field">
                  <label className="swld-label">Duration</label>
                  <input
                    className="swld-input"
                    value={form.duration}
                    onChange={(e) => setForm({ ...form, duration: e.target.value })}
                  />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Issue Date (updates ref year)</label>
                  <input
                    className="swld-input"
                    type="date"
                    value={form.issueDate}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        issueDate: e.target.value,
                        refId: replaceDocRefYear(form.refId, e.target.value),
                      })
                    }
                  />
                </div>
                <div className="swld-field swld-col-span-2">
                  <label className="swld-label">Citation / Description</label>
                  <textarea
                    className="swld-textarea"
                    value={form.summary}
                    onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  />
                </div>
              </>
            )}

            {docType === "offer" && (
              <>
                <div className="swld-field swld-col-span-2">
                  <label className="swld-label">Offer Letter Format</label>
                  <select
                    className="swld-select"
                    value={form.roleType}
                    onChange={(e) => {
                      const nextRole = e.target.value;
                      const isNextEmp = nextRole === "Employee";
                      setForm((prev) => ({
                        ...prev,
                        roleType: nextRole,
                        hoursPerWeek: isNextEmp
                          ? "Monday – Saturday, 10:00 AM – 6:30 PM IST (45 hrs/week)"
                          : "30 hours per week",
                        noticePeriod: isNextEmp ? "30 Days" : "7 days",
                        offerTasks: isNextEmp
                          ? DEFAULT_EMPLOYEE_TASKS
                          : DEFAULT_INTERN_TASKS,
                      }));
                    }}
                  >
                    <option value="Employee">Employee Offer Letter (3-Page Corporate + CTC &amp; Policies)</option>
                    <option value="Intern">Internship Offer Letter (2-Page Track, Stipend &amp; Policies)</option>
                  </select>
                </div>

                <div className="swld-field">
                  <label className="swld-label">Letter Issue Date (updates ref year)</label>
                  <input
                    className="swld-input"
                    type="date"
                    value={form.issueDate}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        issueDate: e.target.value,
                        refId: replaceDocRefYear(form.refId, e.target.value),
                      })
                    }
                  />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Joining / Start Date</label>
                  <input
                    className="swld-input"
                    type="date"
                    value={form.joinDate}
                    onChange={(e) => setForm({ ...form, joinDate: e.target.value })}
                  />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Offer Valid Until</label>
                  <input
                    className="swld-input"
                    type="date"
                    value={form.offerValidUntil || ""}
                    onChange={(e) => setForm({ ...form, offerValidUntil: e.target.value })}
                  />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Work Location / Mode</label>
                  <input
                    className="swld-input"
                    placeholder="e.g. Onsite · Patna, Bihar"
                    value={form.workMode || ""}
                    onChange={(e) => setForm({ ...form, workMode: e.target.value })}
                  />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Recipient Email</label>
                  <input
                    className="swld-input"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Recipient Phone</label>
                  <input
                    className="swld-input"
                    value={form.phone || ""}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                </div>
                <div className="swld-field swld-col-span-2">
                  <label className="swld-label">Candidate Address (optional)</label>
                  <input
                    className="swld-input"
                    placeholder="e.g. Boring Road, Patna, Bihar - 800001"
                    value={form.candidateAddress || ""}
                    onChange={(e) => setForm({ ...form, candidateAddress: e.target.value })}
                  />
                </div>

                {form.roleType === "Employee" ? (
                  <>
                    <div className="swld-field">
                      <label className="swld-label">Employment Type</label>
                      <select
                        className="swld-select"
                        value={form.employmentType || "Full-Time (Permanent)"}
                        onChange={(e) => setForm({ ...form, employmentType: e.target.value })}
                      >
                        <option>Full-Time (Permanent)</option>
                        <option>Fixed-Term Contract</option>
                        <option>Part-Time</option>
                      </select>
                    </div>
                    <div className="swld-field">
                      <label className="swld-label">Reporting Manager</label>
                      <input
                        className="swld-input"
                        placeholder="e.g. Director / Engineering Lead"
                        value={form.reportingManager || ""}
                        onChange={(e) => setForm({ ...form, reportingManager: e.target.value })}
                      />
                    </div>
                    <div className="swld-field swld-col-span-2" style={{ background: "var(--d-soft)", border: "1px solid var(--d-border)", borderRadius: 10, padding: 12 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                        <strong style={{ fontSize: 12.5, color: "var(--d-heading)" }}>
                          Salary &amp; CTC Structure (Annexure A — Auto-Calculated)
                        </strong>
                        <span style={{ fontSize: 12, fontWeight: 800, color: "var(--d-teal-text)" }}>
                          Annual CTC: {formatINR(computeSalaryBreakdown(form).totalAnnualCtc)}
                        </span>
                      </div>
                      <div className="swld-form-grid">
                        <div className="swld-field">
                          <label className="swld-label">Monthly Gross Salary (INR)</label>
                          <input
                            className="swld-input"
                            type="number"
                            min="0"
                            placeholder="e.g. 25000"
                            value={form.monthlySalary || ""}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                monthlySalary: e.target.value,
                                basicSalary: "",
                                hraAmount: "",
                                specialAllowance: "",
                                compensation: `₹${Number(e.target.value || 0).toLocaleString("en-IN")} / month`,
                              })
                            }
                          />
                        </div>
                        <div className="swld-field">
                          <label className="swld-label">Basic Salary (default 50%)</label>
                          <input
                            className="swld-input"
                            type="number"
                            min="0"
                            placeholder="Auto"
                            value={form.basicSalary || ""}
                            onChange={(e) => setForm({ ...form, basicSalary: e.target.value })}
                          />
                        </div>
                        <div className="swld-field">
                          <label className="swld-label">HRA (default 25%)</label>
                          <input
                            className="swld-input"
                            type="number"
                            min="0"
                            placeholder="Auto"
                            value={form.hraAmount || ""}
                            onChange={(e) => setForm({ ...form, hraAmount: e.target.value })}
                          />
                        </div>
                        <div className="swld-field">
                          <label className="swld-label">Special Allowance (remaining)</label>
                          <input
                            className="swld-input"
                            type="number"
                            min="0"
                            placeholder="Auto"
                            value={form.specialAllowance || ""}
                            onChange={(e) => setForm({ ...form, specialAllowance: e.target.value })}
                          />
                        </div>
                        <div className="swld-field">
                          <label className="swld-label">Employer&apos;s PF (default 12% of Basic)</label>
                          <input
                            className="swld-input"
                            type="number"
                            min="0"
                            placeholder="Auto (12% of Basic)"
                            value={form.employerPf ?? ""}
                            onChange={(e) => setForm({ ...form, employerPf: e.target.value })}
                          />
                        </div>
                        <div className="swld-field">
                          <label className="swld-label">Variable / Incentive (monthly)</label>
                          <input
                            className="swld-input"
                            type="number"
                            min="0"
                            placeholder="Optional (0)"
                            value={form.monthlyBonus || ""}
                            onChange={(e) => setForm({ ...form, monthlyBonus: e.target.value })}
                          />
                        </div>
                      </div>
                      <div className="swld-field" style={{ marginTop: 8 }}>
                        <label className="swld-label">Bonus / Perks Note (optional)</label>
                        <input
                          className="swld-input"
                          placeholder="e.g. Performance bonus up to 15% annually"
                          value={form.bonusNote || ""}
                          onChange={(e) => setForm({ ...form, bonusNote: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="swld-field">
                      <label className="swld-label">Probation Period</label>
                      <input
                        className="swld-input"
                        placeholder="e.g. 3 Months"
                        value={form.probationPeriod || ""}
                        onChange={(e) => setForm({ ...form, probationPeriod: e.target.value })}
                      />
                    </div>
                    <div className="swld-field">
                      <label className="swld-label">Annual Leave Policy</label>
                      <input
                        className="swld-input"
                        placeholder="e.g. 12 Paid Leaves / year"
                        value={form.annualLeaves || ""}
                        onChange={(e) => setForm({ ...form, annualLeaves: e.target.value })}
                      />
                    </div>
                    <div className="swld-field">
                      <label className="swld-label">Notice Period (Confirmed)</label>
                      <input
                        className="swld-input"
                        placeholder="e.g. 30 Days"
                        value={form.noticePeriod || ""}
                        onChange={(e) => setForm({ ...form, noticePeriod: e.target.value })}
                      />
                    </div>
                    <div className="swld-field">
                      <label className="swld-label">Notice Period (Probation)</label>
                      <input
                        className="swld-input"
                        placeholder="e.g. 15 Days"
                        value={form.probationNotice || ""}
                        onChange={(e) => setForm({ ...form, probationNotice: e.target.value })}
                      />
                    </div>
                    <div className="swld-field swld-col-span-2">
                      <label className="swld-label">Working Hours Schedule</label>
                      <input
                        className="swld-input"
                        placeholder="e.g. Monday – Saturday, 10:00 AM – 6:30 PM IST (45 hrs/week)"
                        value={form.hoursPerWeek || ""}
                        onChange={(e) => setForm({ ...form, hoursPerWeek: e.target.value })}
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="swld-field">
                      <label className="swld-label">College / University</label>
                      <input
                        className="swld-input"
                        placeholder="e.g. Patna University"
                        value={form.college || ""}
                        onChange={(e) => setForm({ ...form, college: e.target.value })}
                      />
                    </div>
                    <div className="swld-field">
                      <label className="swld-label">Mentor / Supervisor</label>
                      <input
                        className="swld-input"
                        placeholder="e.g. Senior Lead, Engineering"
                        value={form.reportingManager || ""}
                        onChange={(e) => setForm({ ...form, reportingManager: e.target.value })}
                      />
                    </div>
                    <div className="swld-field">
                      <label className="swld-label">Stipend Type</label>
                      <select
                        className="swld-select"
                        value={form.stipendType || "Paid"}
                        onChange={(e) => setForm({ ...form, stipendType: e.target.value })}
                      >
                        <option value="Paid">Paid Internship</option>
                        <option value="Unpaid">Unpaid (Skill &amp; Project-Based)</option>
                      </select>
                    </div>
                    {form.stipendType !== "Unpaid" && (
                      <div className="swld-field">
                        <label className="swld-label">Monthly Stipend</label>
                        <input
                          className="swld-input"
                          placeholder="e.g. ₹8,000 / month"
                          value={form.compensation || ""}
                          onChange={(e) => setForm({ ...form, compensation: e.target.value })}
                        />
                      </div>
                    )}
                    <div className="swld-field">
                      <label className="swld-label">Expected End Date</label>
                      <input
                        className="swld-input"
                        type="date"
                        value={form.endDate || ""}
                        onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                      />
                    </div>
                    <div className="swld-field">
                      <label className="swld-label">Total Duration</label>
                      <input
                        className="swld-input"
                        placeholder="e.g. 3 Months"
                        value={form.duration || ""}
                        onChange={(e) => setForm({ ...form, duration: e.target.value })}
                      />
                    </div>
                    <div className="swld-field">
                      <label className="swld-label">Hours per Week</label>
                      <input
                        className="swld-input"
                        placeholder="e.g. 30 hours per week"
                        value={form.hoursPerWeek || ""}
                        onChange={(e) => setForm({ ...form, hoursPerWeek: e.target.value })}
                      />
                    </div>
                    <div className="swld-field">
                      <label className="swld-label">Prior Notice Period</label>
                      <input
                        className="swld-input"
                        placeholder="e.g. 7 days"
                        value={form.noticePeriod || ""}
                        onChange={(e) => setForm({ ...form, noticePeriod: e.target.value })}
                      />
                    </div>
                    <div className="swld-field swld-col-span-2">
                      <label className="swld-perm-chip" style={{ width: "fit-content" }}>
                        <input
                          type="checkbox"
                          checked={form.ppoEligible !== false}
                          onChange={(e) => setForm({ ...form, ppoEligible: e.target.checked })}
                        />
                        <span>Include Pre-Placement Offer (PPO) / Full-Time Conversion eligibility</span>
                      </label>
                    </div>
                  </>
                )}

                <div className="swld-field swld-col-span-2">
                  <label className="swld-label">Skill Area (in intro paragraph)</label>
                  <input
                    className="swld-input"
                    placeholder="e.g. full-stack web & mobile app development"
                    value={form.skillArea || ""}
                    onChange={(e) => setForm({ ...form, skillArea: e.target.value })}
                  />
                </div>
                <div className="swld-field swld-col-span-2">
                  <label className="swld-label">
                    {form.roleType === "Employee"
                      ? "Roles & Responsibilities (one bullet per line)"
                      : "Learning Scope & Responsibilities (one bullet per line)"}
                  </label>
                  <textarea
                    className="swld-textarea"
                    style={{ minHeight: 140 }}
                    value={form.offerTasks}
                    onChange={(e) => setForm({ ...form, offerTasks: e.target.value })}
                  />
                </div>
              </>
            )}

            {docType === "idcard" && (
              <>
                <div className="swld-field swld-col-span-2">
                  <label className="swld-label">ID Card Photo (PNG / JPG / WebP)</label>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      flexWrap: "wrap",
                      padding: "10px 12px",
                      borderRadius: 12,
                      border: "1px dashed var(--d-border-strong)",
                      background: "var(--d-soft)",
                    }}
                  >
                    <span className="swld-avatar lg">
                      {form.photo ? (
                        <img src={form.photo} alt={form.name || "ID Photo"} />
                      ) : (
                        getInitials(form.name || "SWL")
                      )}
                    </span>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <label className="swld-btn swld-btn-primary swld-btn-sm" style={{ cursor: "pointer" }}>
                        <Upload size={13} /> {form.photo ? "Change Photo" : "Upload Photo"}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          style={{ display: "none" }}
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            try {
                              const dataUrl = await compressImageToDataUrl(file, {
                                maxW: 320,
                                maxH: 320,
                                mime: "image/jpeg",
                                quality: 0.82,
                              });
                              setForm((prev) => ({ ...prev, photo: dataUrl }));
                              notify("Photo uploaded to ID card!");
                            } catch (err) {
                              notify(err?.message || "Failed to load photo");
                            }
                            e.target.value = "";
                          }}
                        />
                      </label>
                      {form.photo && (
                        <button
                          type="button"
                          className="swld-btn swld-btn-danger swld-btn-sm"
                          onClick={() => setForm((prev) => ({ ...prev, photo: "" }))}
                        >
                          <Trash2 size={13} /> Remove
                        </button>
                      )}
                    </div>
                  </div>
                </div>
                <div className="swld-field">
                  <label className="swld-label">Card Type</label>
                  <select
                    className="swld-select"
                    value={form.roleType}
                    onChange={(e) => setForm({ ...form, roleType: e.target.value })}
                  >
                    <option value="Employee">Employee Identity Card</option>
                    <option value="Intern">Intern Identity Card</option>
                  </select>
                </div>
                <div className="swld-field">
                  <label className="swld-label">Issue Date (updates ref year)</label>
                  <input
                    className="swld-input"
                    type="date"
                    value={form.issueDate}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        issueDate: e.target.value,
                        refId: replaceDocRefYear(form.refId, e.target.value),
                      })
                    }
                  />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Employee / Intern ID Code</label>
                  <input
                    className="swld-input"
                    value={form.empCode}
                    onChange={(e) => setForm({ ...form, empCode: e.target.value })}
                    style={{ fontFamily: "ui-monospace, monospace" }}
                  />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Phone Number</label>
                  <input
                    className="swld-input"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Department</label>
                  <select
                    className="swld-select"
                    value={COMPANY_DEPARTMENTS.includes(form.department) ? form.department : "Engineering"}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                  >
                    {COMPANY_DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="swld-field">
                  <label className="swld-label">Date of Birth (DOB)</label>
                  <input
                    className="swld-input"
                    type="date"
                    value={form.dob || ""}
                    onChange={(e) => setForm({ ...form, dob: e.target.value })}
                  />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Blood Group</label>
                  <input
                    className="swld-input"
                    value={form.bloodGroup}
                    onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                  />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Valid Thru</label>
                  <input
                    className="swld-input"
                    value={form.validThru}
                    onChange={(e) => setForm({ ...form, validThru: e.target.value })}
                  />
                </div>
              </>
            )}
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 18, paddingTop: 14, borderTop: "1px solid var(--d-border)" }}>
            <button type="button" className="swld-btn swld-btn-primary" onClick={handleSave}>
              <Save size={14} /> Save &amp; Issue {docType === "idcard" ? "ID Card" : docType === "offer" ? "Offer Letter" : "Certificate"}
            </button>
            <button
              type="button"
              disabled={downloading}
              className="swld-btn swld-btn-ghost"
              onClick={handlePrint}
            >
              <Download size={14} /> {downloading ? "Generating..." : "Download PDF"}
            </button>
            {(docType === "certificate" || docType === "offer") && (
              <button
                type="button"
                className="swld-btn swld-btn-ghost"
                onClick={() => openDocEmailModal(form, docType)}
              >
                <Mail size={14} /> Email PDF
              </button>
            )}
          </div>
        </div>

        {/* Live Printable Preview */}
        <div className="swld-doc-preview swld-print-area" ref={previewRef}>
          <DocumentPreviewSheet docType={docType} form={form} settings={db.settings} />
        </div>
      </div>

      {/* Generated History */}
      <div className="swld-card">
        <div className="swld-card-head">
          <div className="swld-card-title">Saved Document History</div>
          <span className="swld-badge swld-badge-teal">{(db.documents || []).length} Records</span>
        </div>
        {(db.documents || []).length === 0 ? (
          <div style={{ padding: 24, textAlign: "center", color: "var(--d-subtle)", fontSize: 13 }}>
            No documents saved yet. Fill the form above and click &ldquo;Save &amp; Issue&rdquo;.
          </div>
        ) : (
          <div className="swld-table-wrap">
            <table className="swld-table">
              <thead>
                <tr>
                  <th>Ref No</th>
                  <th>Type</th>
                  <th>Recipient</th>
                  <th>Role / Track</th>
                  <th>Issued</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {db.documents.map((doc) => (
                  <tr key={doc.id}>
                    <td style={{ fontFamily: "ui-monospace, monospace", fontSize: 12, fontWeight: 700, color: "var(--d-teal-text)" }}>
                      {normalizeDocRef(doc.refId, doc.type, doc.issueDate)}
                    </td>
                    <td>
                      <span className="swld-badge swld-badge-teal" style={{ textTransform: "capitalize" }}>
                        {doc.type === "idcard"
                          ? "ID Card"
                          : doc.type === "offer"
                          ? doc.roleType === "Employee"
                            ? "Employee Offer (3p)"
                            : "Intern Offer (2p)"
                          : "Certificate"}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 700, color: "var(--d-heading)" }}>{doc.name}</div>
                      {doc.sentToEmail && (
                        <div style={{ fontSize: 11, color: "var(--d-teal-text)", marginTop: 2 }}>
                          Emailed to {doc.sentToEmail}
                        </div>
                      )}
                    </td>
                    <td>{doc.designation}</td>
                    <td>{formatDate(doc.issueDate)}</td>
                    <td>
                      <div className="swld-row-actions">
                        <button
                          type="button"
                          className="swld-btn swld-btn-ghost swld-btn-sm"
                          onClick={() => {
                            setDocType(doc.type);
                            setForm({
                              ...form,
                              ...doc,
                              refId: normalizeDocRef(doc.refId, doc.type, doc.issueDate),
                            });
                          }}
                        >
                          Open
                        </button>
                        {(doc.type === "certificate" || doc.type === "offer") && (
                          <button
                            type="button"
                            className="swld-btn swld-btn-ghost swld-btn-sm"
                            onClick={() => openDocEmailModal(doc, doc.type)}
                            title={`Email ${doc.type === "offer" ? "offer letter" : "certificate"} PDF`}
                          >
                            <Mail size={13} /> Email
                          </button>
                        )}
                        <button
                          type="button"
                          className="swld-btn swld-btn-danger swld-btn-sm"
                          onClick={() => removeDoc(doc.id)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {emailTarget && (
        <SendDocumentEmailModal
          docLabel={emailTarget._docType === "offer" ? "Offer Letter" : "Certificate"}
          refNo={normalizeDocRef(emailTarget.refId, emailTarget._docType, emailTarget.issueDate)}
          defaultEmail={emailTarget.email || ""}
          defaultName={emailTarget.name || ""}
          filename={`SmartWebLens-${emailTarget._docType === "offer" ? "OfferLetter" : "Certificate"}-${normalizeDocRef(emailTarget.refId, emailTarget._docType, emailTarget.issueDate)}.pdf`}
          sending={sendingEmail}
          onClose={() => setEmailTarget(null)}
          onSend={handleSendDocEmail}
        />
      )}
    </div>
  );
}
