"use client";

import React, { useMemo, useState } from "react";
import { Award, Download, Eye, FileSignature, IdCard, Printer, Save, Trash2, X } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import {
  formatDate,
  formatDocRef,
  getInitials,
  normalizeDocRef,
  replaceDocRefYear,
  todayISO,
  uid,
  updateAdminDB,
} from "@/lib/admin-store";

// Real scannable QR code with embedded SmartWebLens logo (vector SVG for crisp PDF/print)
function MiniQr({ value, size = 90 }) {
  const logoWidth = Math.round(size * 0.36);
  const logoHeight = Math.round(logoWidth * 0.62);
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
          src: "/swl-assets/logo.png",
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

// Reusable branded document preview (Certificate / Offer Letter / ID Card)
function DocumentPreviewSheet({ docType, form, settings }) {
  const s = settings || {};
  const displayRef = normalizeDocRef(form.refId, docType, form.issueDate);

  if (docType === "certificate") {
    return (
      <div className="swld-cert-sheet">
        <img src="/swl2.PNG?v=3" alt={s.companyName} style={{ height: 42, margin: "0 auto 12px" }} />
        <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.2em", textTransform: "uppercase", color: "#009f91" }}>
          {s.companyName} · {s.website}
        </div>
        <h2 style={{ fontFamily: "var(--font-head)", fontSize: 28, fontWeight: 800, color: "#075b62", margin: "12px 0 8px" }}>
          {form.certKind}
        </h2>
        <p style={{ fontSize: 13, color: "#536174", marginBottom: 14 }}>This is proudly presented to</p>
        <div style={{ fontSize: 30, fontWeight: 800, color: "#102033", borderBottom: "2px solid #009f91", display: "inline-block", padding: "0 24px 6px", marginBottom: 16 }}>
          {form.name || "Recipient Name"}
        </div>
        <p style={{ fontSize: 13.5, color: "#334155", maxWidth: 520, margin: "0 auto 12px", lineHeight: 1.7 }}>
          for successfully completing <strong>{form.designation}</strong> ({form.department}) over{" "}
          <strong>{form.duration}</strong>. {form.summary}
        </p>
        {form.empCode && (
          <div style={{ fontSize: 12, color: "#475569", marginTop: 6, fontFamily: "ui-monospace, monospace" }}>
            ID Code: <strong>{form.empCode}</strong>
          </div>
        )}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: 32, paddingTop: 18, borderTop: "1px dashed #cbd5e1", textAlign: "left" }}>
          <div>
            <MiniQr
              size={92}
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
            <div style={{ fontSize: 10.5, color: "#475569", marginTop: 5, fontFamily: "ui-monospace, monospace", fontWeight: 700 }}>
              Ref: {displayRef}
            </div>
          </div>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: "#102033" }}>{formatDate(form.issueDate)}</div>
            <div style={{ fontSize: 11, color: "#64748b", borderTop: "1px solid #94a3b8", paddingTop: 4, marginTop: 4 }}>
              Date of Issue
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontFamily: "Georgia, serif", fontStyle: "italic", fontSize: 17, color: "#075b62", fontWeight: 700 }}>
              {s.companyName}
            </div>
            <div style={{ fontSize: 11, color: "#64748b", borderTop: "1px solid #94a3b8", paddingTop: 4, marginTop: 4 }}>
              {s.signatoryName}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (docType === "offer") {
    return (
      <div className="swld-letter-sheet">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", borderBottom: "3px solid #075b62", paddingBottom: 14, marginBottom: 22 }}>
          <div>
            <img src="/swl2.PNG?v=3" alt={s.companyName} style={{ height: 36, marginBottom: 6 }} />
            <div style={{ fontSize: 11.5, color: "#536174" }}>{s.address}</div>
          </div>
          <div style={{ textAlign: "right", fontSize: 11.5, color: "#536174" }}>
            <div>{s.email}</div>
            <div>{s.phone}</div>
            <div>{s.website}</div>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 18 }}>
          <span style={{ fontFamily: "ui-monospace, monospace" }}>
            <strong>Ref:</strong> {displayRef}
          </span>
          <span><strong>Date:</strong> {formatDate(form.issueDate)}</span>
        </div>

        <h3 style={{ fontSize: 17, fontWeight: 800, color: "#075b62", textAlign: "center", textDecoration: "underline", marginBottom: 18 }}>
          {form.roleType === "Intern" ? "INTERNSHIP OFFER LETTER" : "EMPLOYMENT OFFER LETTER"}
        </h3>

        <p style={{ marginBottom: 12 }}>Dear <strong>{form.name || "Candidate Name"}</strong>,</p>
        <p style={{ marginBottom: 12 }}>
          We are pleased to extend this offer to join <strong>{s.companyName}</strong> as{" "}
          <strong>{form.designation}</strong> in our <strong>{form.department}</strong> team.
          Your tentative joining date is <strong>{formatDate(form.joinDate)}</strong> ({form.workMode}).
        </p>

        <table style={{ width: "100%", borderCollapse: "collapse", margin: "16px 0", fontSize: 12.5 }}>
          <tbody>
            <tr>
              <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", background: "#f0f9f8", fontWeight: 700, width: "40%" }}>Employee / Intern ID</td>
              <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", fontFamily: "ui-monospace, monospace" }}>{form.empCode}</td>
            </tr>
            <tr>
              <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", background: "#f0f9f8", fontWeight: 700 }}>Position</td>
              <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1" }}>{form.designation}</td>
            </tr>
            <tr>
              <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", background: "#f0f9f8", fontWeight: 700 }}>Compensation / Stipend</td>
              <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1" }}>{form.compensation}</td>
            </tr>
            <tr>
              <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", background: "#f0f9f8", fontWeight: 700 }}>Start Date</td>
              <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1" }}>{formatDate(form.joinDate)}</td>
            </tr>
            <tr>
              <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", background: "#f0f9f8", fontWeight: 700 }}>Work Location</td>
              <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1" }}>{form.workMode}</td>
            </tr>
          </tbody>
        </table>

        <p style={{ marginBottom: 18 }}>{form.summary}</p>
        <p style={{ marginBottom: 24 }}>
          We look forward to welcoming you to the SmartWebLens team. Please sign and confirm your acceptance.
        </p>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: 28 }}>
          <div>
            <div style={{ fontWeight: 800, color: "#075b62" }}>{s.signatoryName}</div>
            <div style={{ fontSize: 11.5, color: "#64748b" }}>{s.signatoryTitle}, {s.companyName}</div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ borderTop: "1px solid #64748b", paddingTop: 4, width: 160, fontSize: 11.5, color: "#64748b" }}>
              Candidate Signature
            </div>
          </div>
        </div>
      </div>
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
        <div className="swld-id-avatar-lg">{getInitials(form.name || "SWL")}</div>
        <div style={{ textAlign: "center", padding: "0 16px 16px", flex: 1 }}>
          <div style={{ fontSize: 18, fontWeight: 800, color: "#102033" }}>
            {form.name || "Full Name"}
          </div>
          <div style={{ fontSize: 12, fontWeight: 700, color: "#009f91", marginBottom: 14 }}>
            {form.designation}
          </div>
          <div style={{ textAlign: "left", fontSize: 11.5, display: "flex", flexDirection: "column", gap: 6, borderTop: "1px solid #e2e8f0", paddingTop: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 6 }}>
              <span style={{ color: "#64748b" }}>ID No:</span>
              <strong style={{ fontFamily: "ui-monospace, monospace" }}>{form.empCode}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 6 }}>
              <span style={{ color: "#64748b" }}>Dept:</span>
              <strong>{form.department}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 6 }}>
              <span style={{ color: "#64748b" }}>Blood Group:</span>
              <strong style={{ color: "#dc2626" }}>{form.bloodGroup}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 6 }}>
              <span style={{ color: "#64748b" }}>Valid Thru:</span>
              <strong>{form.validThru}</strong>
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
          <div style={{ marginTop: 8, fontSize: 11, color: "#075b62", fontWeight: 700, borderTop: "1px solid #cbd5e1", width: "100%", paddingTop: 6 }}>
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

  const handleDownload = (doc) => {
    setSelectedDoc(doc);
    setTimeout(() => window.print(), 180);
  };

  return (
    <div>
      <div className="swld-card" style={{ marginBottom: 18 }}>
        <div className="swld-card-head" style={{ marginBottom: 4 }}>
          <div>
            <div className="swld-card-title">My Documents</div>
            <div className="swld-card-sub">
              Admin jab aapka Certificate, Offer Letter ya ID Card generate karega, wo yahan download ke liye dikh jayega.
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
                        {doc.type === "idcard" ? "ID Card" : doc.type === "offer" ? "Offer Letter" : "Certificate"}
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
          <div className="swld-modal" style={{ maxWidth: 820 }} onClick={(e) => e.stopPropagation()}>
            <div className="swld-modal-head">
              <div className="swld-modal-title" style={{ textTransform: "capitalize" }}>
                {selectedDoc.type === "idcard" ? "ID Card" : selectedDoc.type === "offer" ? "Offer Letter" : "Certificate"} —{" "}
                {normalizeDocRef(selectedDoc.refId, selectedDoc.type, selectedDoc.issueDate)}
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" className="swld-btn swld-btn-primary swld-btn-sm" onClick={() => window.print()}>
                  <Download size={14} /> Download / Print PDF
                </button>
                <button type="button" className="swld-icon-btn" onClick={() => setSelectedDoc(null)}>
                  <X size={16} />
                </button>
              </div>
            </div>
            <div className="swld-doc-preview swld-print-area">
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
  const initialPerson = initialDoc?.person;
  const initialDate = todayISO();

  const [form, setForm] = useState(() => ({
    recipientId: initialPerson?.id || "",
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
    bloodGroup: initialPerson?.bloodGroup || "O+",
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
    setForm((prev) => ({
      ...prev,
      recipientId: p.id,
      name: p.name,
      email: p.email || "",
      phone: p.phone || "",
      roleType: p._kind,
      designation: p.designation || p.track || "",
      department: p.department || p.track || "",
      college: p.college || "",
      empCode: p.empCode || p.internCode || prev.empCode,
      bloodGroup: p.bloodGroup || "O+",
      compensation: `₹${Number(p.salary || p.stipend || 0).toLocaleString("en-IN")} / month`,
      joinDate: p.joinDate || p.startDate || todayISO(),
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
    updateAdminDB(
      (prev) => ({
        ...prev,
        documents: [
          {
            id: uid("doc"),
            type: docType,
            ...form,
            refId: cleanRef,
            issuedBy: session?.name || "Super Admin",
            createdAt: new Date().toISOString(),
          },
          ...(prev.documents || []),
        ],
      }),
      {
        actor: session?.name,
        type: "Document",
        message: `Generated ${docType} (${cleanRef}) for ${form.name}.`,
      }
    );
    notify(`${docType.toUpperCase()} (${cleanRef}) saved & visible to recipient!`);
  };

  const handlePrint = () => {
    window.print();
  };

  const removeDoc = (id) => {
    updateAdminDB((prev) => ({
      ...prev,
      documents: (prev.documents || []).filter((d) => d.id !== id),
    }));
    notify("Document record removed");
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
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="swld-btn swld-btn-ghost swld-btn-sm" onClick={handleSave}>
              <Save size={14} /> Save &amp; Issue
            </button>
            <button type="button" className="swld-btn swld-btn-primary swld-btn-sm" onClick={handlePrint}>
              <Printer size={14} /> Download / Print PDF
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
                placeholder="e.g. Aman Raj"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="swld-field">
              <label className="swld-label">Reference No (SWL/TYPE/YEAR/NO)</label>
              <input
                className="swld-input"
                value={form.refId}
                onChange={(e) => setForm({ ...form, refId: e.target.value })}
                style={{ fontFamily: "ui-monospace, monospace" }}
              />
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
                <div className="swld-field">
                  <label className="swld-label">Compensation / Stipend</label>
                  <input
                    className="swld-input"
                    value={form.compensation}
                    onChange={(e) => setForm({ ...form, compensation: e.target.value })}
                  />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Joining Date</label>
                  <input
                    className="swld-input"
                    type="date"
                    value={form.joinDate}
                    onChange={(e) => setForm({ ...form, joinDate: e.target.value })}
                  />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Work Mode &amp; Location</label>
                  <input
                    className="swld-input"
                    value={form.workMode}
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
                <div className="swld-field swld-col-span-2">
                  <label className="swld-label">Offer Remarks / Key Terms</label>
                  <textarea
                    className="swld-textarea"
                    value={form.summary}
                    onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  />
                </div>
              </>
            )}

            {docType === "idcard" && (
              <>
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
        </div>

        {/* Live Printable Preview */}
        <div className="swld-doc-preview swld-print-area">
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
                        {doc.type === "idcard" ? "ID Card" : doc.type === "offer" ? "Offer Letter" : "Certificate"}
                      </span>
                    </td>
                    <td style={{ fontWeight: 700, color: "var(--d-heading)" }}>{doc.name}</td>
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
    </div>
  );
}
