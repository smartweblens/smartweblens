"use client";

import React, { useState } from "react";
import { Award, FileSignature, IdCard, Printer, Save, Trash2 } from "lucide-react";
import { formatDate, getInitials, todayISO, uid, updateAdminDB } from "@/lib/admin-store";

// Deterministic decorative QR-style matrix based on code string
function MiniQr({ code }) {
  const seed = (code || "SWL").split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  const cells = [];
  for (let i = 0; i < 49; i++) {
    const isCorner =
      (i < 3 || (i >= 7 && i < 10) || (i >= 14 && i < 17)) && i % 7 < 3;
    const filled = isCorner || ((seed * (i + 3) + i * 17) % 5 < 2);
    cells.push(
      <span
        key={i}
        style={{
          background: filled ? "#075b62" : "transparent",
          borderRadius: 1,
        }}
      />
    );
  }
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(7, 1fr)",
        gap: 2,
        width: 56,
        height: 56,
        padding: 4,
        border: "1px solid #cbd5e1",
        borderRadius: 6,
        background: "#ffffff",
      }}
      title={code}
    >
      {cells}
    </div>
  );
}

export default function DocumentsTab({ db, session, notify, initialDoc }) {
  const s = db.settings || {};
  const [docType, setDocType] = useState(initialDoc?.type || "certificate");

  const initialPerson = initialDoc?.person;
  const [form, setForm] = useState(() => ({
    refId: `SWL-${(initialDoc?.type || "CERT").slice(0, 4).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`,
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
    joinDate: initialPerson?.startDate || initialPerson?.joinDate || todayISO(),
    issueDate: todayISO(),
    validThru: "Dec 2027",
    workMode: "Onsite · Patna, Bihar",
    bloodGroup: initialPerson?.bloodGroup || "O+",
    empCode: initialPerson?.internCode || initialPerson?.empCode || "SWL/INT/2026/260",
    summary:
      "Demonstrated strong technical ownership, punctual delivery, and collaborative problem-solving across live client web and mobile application projects.",
  }));

  const allPeople = [
    ...(db.employees || []).map((e) => ({ ...e, _kind: "Employee" })),
    ...(db.interns || []).map((i) => ({ ...i, _kind: "Intern" })),
  ];

  const loadPerson = (personId) => {
    const p = allPeople.find((x) => x.id === personId);
    if (!p) return;
    setForm((prev) => ({
      ...prev,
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
    const prefix = type === "certificate" ? "CERT" : type === "offer" ? "OFR" : "ID";
    setForm((prev) => ({
      ...prev,
      refId: `SWL-${prefix}-${Math.floor(1000 + Math.random() * 9000)}`,
    }));
  };

  const handleSave = () => {
    if (!form.name.trim()) {
      notify("Please enter recipient name first");
      return;
    }
    updateAdminDB(
      (prev) => ({
        ...prev,
        documents: [
          {
            id: uid("doc"),
            type: docType,
            ...form,
            issuedBy: session?.name || "Super Admin",
            createdAt: new Date().toISOString(),
          },
          ...(prev.documents || []),
        ],
      }),
      {
        actor: session?.name,
        type: "Document",
        message: `Generated ${docType} (${form.refId}) for ${form.name}.`,
      }
    );
    notify(`${docType.toUpperCase()} saved to document history!`);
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
              <Save size={14} /> Save Record
            </button>
            <button type="button" className="swld-btn swld-btn-primary swld-btn-sm" onClick={handlePrint}>
              <Printer size={14} /> Print / Save PDF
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
              <label className="swld-label">Reference / Verification ID</label>
              <input
                className="swld-input"
                value={form.refId}
                onChange={(e) => setForm({ ...form, refId: e.target.value })}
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
                  <label className="swld-label">Issue Date</label>
                  <input
                    className="swld-input"
                    type="date"
                    value={form.issueDate}
                    onChange={(e) => setForm({ ...form, issueDate: e.target.value })}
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
                  <label className="swld-label">Work Mode & Location</label>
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
          {docType === "certificate" && (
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
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: 32, paddingTop: 18, borderTop: "1px dashed #cbd5e1", textAlign: "left" }}>
                <div>
                  <MiniQr code={form.refId} />
                  <div style={{ fontSize: 10.5, color: "#64748b", marginTop: 5, fontFamily: "ui-monospace, monospace" }}>
                    ID: {form.refId}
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
          )}

          {docType === "offer" && (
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
                <span><strong>Ref:</strong> {form.refId}</span>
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
                    <td style={{ padding: "8px 12px", border: "1px solid #cbd5e1", background: "#f0f9f8", fontWeight: 700, width: "40%" }}>Position</td>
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
          )}

          {docType === "idcard" && (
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
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "#64748b" }}>ID No:</span>
                      <strong style={{ fontFamily: "ui-monospace, monospace" }}>{form.empCode}</strong>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "#64748b" }}>Dept:</span>
                      <strong>{form.department}</strong>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "#64748b" }}>Blood Group:</span>
                      <strong style={{ color: "#dc2626" }}>{form.bloodGroup}</strong>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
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
                    Terms & Emergency Info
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
                  <MiniQr code={`${form.empCode}-${form.refId}`} />
                  <div style={{ fontSize: 10, fontFamily: "ui-monospace, monospace", color: "#64748b" }}>
                    Verify: {form.refId}
                  </div>
                  <div style={{ marginTop: 8, fontSize: 11, color: "#075b62", fontWeight: 700, borderTop: "1px solid #cbd5e1", width: "100%", paddingTop: 6 }}>
                    {s.signatoryName}
                  </div>
                </div>
              </div>
            </div>
          )}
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
            No documents saved yet. Fill the form above and click &ldquo;Save Record&rdquo;.
          </div>
        ) : (
          <div className="swld-table-wrap">
            <table className="swld-table">
              <thead>
                <tr>
                  <th>Ref ID</th>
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
                    <td style={{ fontFamily: "ui-monospace, monospace", fontSize: 12 }}>{doc.refId}</td>
                    <td><span className="swld-badge swld-badge-teal" style={{ textTransform: "capitalize" }}>{doc.type}</span></td>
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
                            setForm({ ...form, ...doc });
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
