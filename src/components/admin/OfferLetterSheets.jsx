"use client";

import React, { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { formatDate } from "@/lib/admin-store";

const A4_W = 794;
const A4_H = 1123;

export const DEFAULT_EMPLOYEE_TASKS = [
  "Design, develop, test, and maintain scalable web and mobile applications aligned with project architecture.",
  "Collaborate with product managers, designers, and fellow engineers to deliver client features on schedule.",
  "Write clean, well-documented, secure code and actively participate in peer code reviews.",
  "Troubleshoot, debug, and optimize application performance, responsiveness, and database queries.",
  "Maintain Git repositories, deployment workflows, and technical documentation in compliance with company standards.",
  "Support client communication, demos, and post-launch maintenance as assigned by the reporting manager.",
].join("\n");

export const DEFAULT_INTERN_TASKS = [
  "Assist in developing and maintaining responsive web and mobile application modules.",
  "Build UI components, integrate REST APIs, and follow structured coding conventions.",
  "Work closely with assigned mentors to debug, test, and improve product performance.",
  "Participate in daily stand-ups, sprint reviews, and code review sessions.",
  "Document learnings, complete assigned milestones, and submit project deliverables on time.",
].join("\n");

export const formatINR = (num) => {
  const n = Math.round(Number(num) || 0);
  return `₹${n.toLocaleString("en-IN")}`;
};

export const computeSalaryBreakdown = (form = {}) => {
  const parseAmount = (v) => {
    const cleaned = String(v ?? "").replace(/[^0-9.]/g, "");
    const n = Number(cleaned);
    return Number.isFinite(n) && n > 0 ? n : 0;
  };

  let monthlyGross = parseAmount(form.monthlySalary);
  if (!monthlyGross && form.compensation) {
    monthlyGross = parseAmount(form.compensation);
  }

  const basic =
    parseAmount(form.basicSalary) || Math.round(monthlyGross * 0.5);
  const hra =
    parseAmount(form.hraAmount) || Math.round(monthlyGross * 0.25);
  const specialAllowance =
    form.specialAllowance !== undefined && form.specialAllowance !== ""
      ? parseAmount(form.specialAllowance)
      : Math.max(0, Math.round(monthlyGross - basic - hra));

  const computedMonthly = basic + hra + specialAllowance;
  const employerPf = parseAmount(form.employerPf);
  const monthlyBonus = parseAmount(form.monthlyBonus);
  const totalMonthlyCtc = computedMonthly + employerPf + monthlyBonus;

  return {
    basic,
    hra,
    specialAllowance,
    monthlyGross: computedMonthly,
    annualGross: computedMonthly * 12,
    employerPf,
    annualPf: employerPf * 12,
    monthlyBonus,
    annualBonus: monthlyBonus * 12,
    totalMonthlyCtc,
    totalAnnualCtc: totalMonthlyCtc * 12,
  };
};

function OrdinalDate({ iso }) {
  if (!iso) return "—";
  const d = new Date(`${String(iso).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return String(iso);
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

function OfferQr({ value, size = 76 }) {
  const logoWidth = Math.round(size * 0.4);
  const logoHeight = Math.round(logoWidth * 0.44);
  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 4,
        border: "1px solid #cbd5e1",
        borderRadius: 8,
        background: "#ffffff",
      }}
      title="Scan to verify offer letter"
    >
      <QRCodeSVG
        value={value || "https://www.smartweblens.in"}
        size={size}
        level="H"
        bgColor="#ffffff"
        fgColor="#0b3d5c"
        includeMargin={false}
        imageSettings={{
          src: "/swl2.PNG?v=3",
          height: logoHeight,
          width: logoWidth,
          excavate: true,
        }}
      />
    </div>
  );
}

// Scales fixed 794x1123 A4 portrait pages smoothly to fit preview width
function ScaledA4Page({ children }) {
  const outerRef = useRef(null);
  const [scale, setScale] = useState(0.65);

  useEffect(() => {
    const el = outerRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setScale(Math.min(1, w / A4_W));
    };
    const raf = requestAnimationFrame(update);
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return (
    <div
      ref={outerRef}
      style={{
        position: "relative",
        width: "100%",
        height: Math.round(A4_H * scale),
        overflow: "hidden",
        borderRadius: 8,
        boxShadow: "0 10px 28px rgba(15, 23, 42, 0.14)",
        border: "1px solid #cbd5e1",
        background: "#ffffff",
      }}
    >
      <div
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

function LetterheadFull({ settings }) {
  const s = settings || {};
  const companyUpper = (s.companyName || "SMART WEB LENS").toUpperCase();
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 16,
        borderBottom: "2.5px solid #0b3d5c",
        paddingBottom: 14,
        marginBottom: 18,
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
              fontFamily: "var(--font-head), 'Sora', Arial, sans-serif",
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
              fontSize: 10,
              fontWeight: 800,
              letterSpacing: "0.14em",
              color: "#00897b",
              marginTop: 2,
            }}
          >
            DIGITAL SOLUTIONS &amp; SOFTWARE ENGINEERING
          </div>
          <div style={{ fontSize: 10, color: "#475569", marginTop: 2 }}>
            Web Development · Mobile Apps · Custom Software · SEO
          </div>
        </div>
      </div>

      <div style={{ textAlign: "right", fontSize: 10, color: "#334155", lineHeight: 1.55 }}>
        <div style={{ fontWeight: 800, color: "#0b3d5c", letterSpacing: "0.05em" }}>
          OFFICIAL CORRESPONDENCE
        </div>
        <div>{s.address || "Patna, Bihar, India"}</div>
        <div>Phone: {s.phone || "+91 7070174487"}</div>
        <div>
          {s.email || "info@smartweblens.in"} · {s.website || "www.smartweblens.in"}
        </div>
      </div>
    </div>
  );
}

function LetterheadCompact({ settings, title, refId }) {
  const s = settings || {};
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        borderBottom: "1.5px solid #0b3d5c",
        paddingBottom: 10,
        marginBottom: 18,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <img
          src="/swl2.PNG?v=3"
          alt={s.companyName || "Smart Web Lens"}
          style={{ height: 30, width: "auto", objectFit: "contain", display: "block" }}
        />
        <span style={{ fontSize: 12.5, fontWeight: 800, color: "#0b3d5c", letterSpacing: "0.03em" }}>
          {(s.companyName || "Smart Web Lens").toUpperCase()} — {title}
        </span>
      </div>
      <span style={{ fontSize: 10.5, fontFamily: "ui-monospace, monospace", fontWeight: 700, color: "#475569" }}>
        Ref: {refId}
      </span>
    </div>
  );
}

function PageFooter({ settings, pageNum, totalPages, refId }) {
  const s = settings || {};
  return (
    <div
      style={{
        marginTop: "auto",
        paddingTop: 10,
        borderTop: "1px solid #cbd5e1",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        fontSize: 9.5,
        color: "#64748b",
      }}
    >
      <span>
        <strong>{s.companyName || "Smart Web Lens"}</strong> · Confidential Document · Ref: {refId}
      </span>
      <span>{s.website || "www.smartweblens.in"}</span>
      <span style={{ fontWeight: 700, color: "#0b3d5c" }}>
        Page {pageNum} of {totalPages}
      </span>
    </div>
  );
}

function SectionHeading({ number, title }) {
  return (
    <div
      style={{
        fontSize: 11.5,
        fontWeight: 800,
        color: "#0b3d5c",
        textTransform: "uppercase",
        letterSpacing: "0.05em",
        borderLeft: "3.5px solid #075b62",
        paddingLeft: 8,
        margin: "12px 0 6px",
      }}
    >
      {number ? `${number}. ` : ""}
      {title}
    </div>
  );
}

const pageShellStyle = {
  width: A4_W,
  height: A4_H,
  padding: "36px 44px 26px",
  background: "#ffffff",
  color: "#1e293b",
  fontFamily: "var(--font-body), Arial, sans-serif",
  fontSize: 11.4,
  lineHeight: 1.56,
  display: "flex",
  flexDirection: "column",
  boxSizing: "border-box",
  position: "relative",
};

const thStyle = {
  padding: "7px 10px",
  textAlign: "left",
  fontSize: 10,
  fontWeight: 800,
  textTransform: "uppercase",
  letterSpacing: "0.04em",
  color: "#ffffff",
  background: "#0b3d5c",
  border: "1px solid #0b3d5c",
};

const tdLabelStyle = {
  padding: "6px 10px",
  fontSize: 10.8,
  fontWeight: 700,
  color: "#334155",
  background: "#f8fafc",
  border: "1px solid #cbd5e1",
  width: "28%",
};

const tdValStyle = {
  padding: "6px 10px",
  fontSize: 10.8,
  color: "#0f172a",
  border: "1px solid #cbd5e1",
  width: "22%",
};

export function OfferLetterDocument({ form, settings, displayRef }) {
  const s = settings || {};
  const isIntern = form.roleType === "Intern";
  const taskLines = String(
    form.offerTasks || (isIntern ? DEFAULT_INTERN_TASKS : DEFAULT_EMPLOYEE_TASKS)
  )
    .split("\n")
    .map((l) => l.replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean);

  const verifyUrl = [
    `${s.companyName || "SmartWebLens"} ${isIntern ? "Internship" : "Employment"} Offer Letter`,
    `Ref: ${displayRef}`,
    `Candidate: ${form.name || ""}`,
    form.empCode ? `ID: ${form.empCode}` : null,
    `Role: ${form.designation || ""}`,
    `Issued: ${formatDate(form.issueDate)}`,
    `https://${String(s.website || "www.smartweblens.in").replace(/^https?:\/\//, "")}`,
  ]
    .filter(Boolean)
    .join("\n");

  // ── SEPARATE 2-PAGE INTERNSHIP OFFER LETTER ──
  if (isIntern) {
    const stipendText =
      form.stipendType === "Unpaid"
        ? "Unpaid (Project & Skill-Based Internship)"
        : form.compensation || "₹8,000 / month";
    const endDateText = form.endDate ? formatDate(form.endDate) : "As per duration";
    const ppoText =
      form.ppoEligible === false
        ? "Completion certificate issued upon meeting project goals."
        : "Top-performing interns may be considered for a Pre-Placement Offer (PPO) / Full-Time role based on evaluation.";

    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
        {/* INTERN PAGE 1 */}
        <ScaledA4Page>
          <div className="swld-pdf-page" style={pageShellStyle}>
            <LetterheadFull settings={s} />

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 11, marginBottom: 14 }}>
              <span>
                <strong>Ref. No.:</strong>{" "}
                <span style={{ fontFamily: "ui-monospace, monospace", fontWeight: 700 }}>{displayRef}</span>
              </span>
              <span
                style={{
                  padding: "3px 10px",
                  borderRadius: 999,
                  background: "#e0f2fe",
                  color: "#0369a1",
                  fontSize: 9.5,
                  fontWeight: 800,
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                }}
              >
                Internship Offer Letter
              </span>
              <span>
                <strong>Date:</strong> <OrdinalDate iso={form.issueDate} />
              </span>
            </div>

            <div style={{ background: "#f8fafc", border: "1px solid #cbd5e1", borderRadius: 8, padding: "11px 14px", marginBottom: 14, fontSize: 11 }}>
              <div style={{ fontSize: 9.5, fontWeight: 800, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 3 }}>
                To
              </div>
              <div style={{ fontSize: 13.5, fontWeight: 800, color: "#0b3d5c" }}>
                {form.name || "Intern Name"}
              </div>
              {form.college && <div>{form.college}</div>}
              {form.candidateAddress && <div>{form.candidateAddress}</div>}
              <div style={{ color: "#475569", marginTop: 2 }}>
                {[form.email, form.phone].filter(Boolean).join(" · ") || "—"}
              </div>
            </div>

            <div style={{ fontSize: 13, fontWeight: 800, color: "#075b62", marginBottom: 10, textAlign: "center", textDecoration: "underline", textUnderlineOffset: "3px" }}>
              Subject: Offer of Internship — {form.designation || "Software Development Intern"}
            </div>

            <p style={{ marginBottom: 9 }}>
              Dear <strong>{form.name || "Candidate"}</strong>,
            </p>
            <p style={{ marginBottom: 12 }}>
              We are pleased to offer you an internship opportunity as{" "}
              <strong>{form.designation || "Software Development Intern"}</strong> in the{" "}
              <strong>{form.department || "Engineering"}</strong> team at{" "}
              <strong>{s.companyName || "Smart Web Lens"}</strong>. Based on your profile and skills in{" "}
              <strong>{form.skillArea || form.department || "software development"}</strong>, we believe
              this internship will give you valuable hands-on experience working on real-world projects.
            </p>

            <SectionHeading number="1" title="Internship Overview & Details" />
            <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 14 }}>
              <tbody>
                <tr>
                  <td style={tdLabelStyle}>Internship Role</td>
                  <td style={tdValStyle}>{form.designation || "Developer Intern"}</td>
                  <td style={tdLabelStyle}>Intern ID</td>
                  <td style={{ ...tdValStyle, fontFamily: "ui-monospace, monospace", fontWeight: 700 }}>{form.empCode || "—"}</td>
                </tr>
                <tr>
                  <td style={tdLabelStyle}>Department / Track</td>
                  <td style={tdValStyle}>{form.department || "Engineering"}</td>
                  <td style={tdLabelStyle}>Duration</td>
                  <td style={tdValStyle}>{form.duration || "3 Months"}</td>
                </tr>
                <tr>
                  <td style={tdLabelStyle}>Start Date</td>
                  <td style={tdValStyle}><OrdinalDate iso={form.joinDate} /></td>
                  <td style={tdLabelStyle}>Expected End Date</td>
                  <td style={tdValStyle}>{endDateText}</td>
                </tr>
                <tr>
                  <td style={tdLabelStyle}>Work Mode / Location</td>
                  <td style={tdValStyle}>{form.workMode || "Onsite · Patna, Bihar"}</td>
                  <td style={tdLabelStyle}>Weekly Schedule</td>
                  <td style={tdValStyle}>{form.hoursPerWeek || "30 hours per week"}</td>
                </tr>
                <tr>
                  <td style={tdLabelStyle}>Mentor / Supervisor</td>
                  <td style={tdValStyle}>{form.reportingManager || "Senior Lead, Engineering"}</td>
                  <td style={tdLabelStyle}>Notice Period</td>
                  <td style={tdValStyle}>{form.noticePeriod || "7 days"}</td>
                </tr>
              </tbody>
            </table>

            <SectionHeading number="2" title="Stipend & Program Benefits" />
            <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 14 }}>
              <thead>
                <tr>
                  <th style={thStyle}>Component</th>
                  <th style={thStyle}>Details</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={{ ...tdLabelStyle, width: "34%" }}>Monthly Stipend</td>
                  <td style={{ ...tdValStyle, width: "66%", fontWeight: 800, color: "#0b3d5c" }}>{stipendText}</td>
                </tr>
                <tr>
                  <td style={{ ...tdLabelStyle, width: "34%" }}>Certificate &amp; Recognition</td>
                  <td style={{ ...tdValStyle, width: "66%" }}>
                    Official Internship Completion Certificate &amp; performance-based Letter of Recommendation.
                  </td>
                </tr>
                <tr>
                  <td style={{ ...tdLabelStyle, width: "34%" }}>Mentorship &amp; Growth</td>
                  <td style={{ ...tdValStyle, width: "66%" }}>{ppoText}</td>
                </tr>
                {form.stipendType !== "Unpaid" && (
                  <tr>
                    <td style={{ ...tdLabelStyle, width: "34%" }}>Disbursement Schedule</td>
                    <td style={{ ...tdValStyle, width: "66%" }}>
                      Paid via bank transfer / UPI between the 5th and 10th of the following month, subject to attendance and task completion.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            <SectionHeading number="3" title="Learning Scope & Responsibilities" />
            <ul style={{ margin: "0 0 12px 18px", padding: 0, listStyleType: "disc" }}>
              {taskLines.map((line, i) => (
                <li key={i} style={{ marginBottom: 5 }}>
                  {line}
                </li>
              ))}
            </ul>

            <p style={{ marginTop: 4, fontSize: 10.8, color: "#475569" }}>
              Please note that this internship is a fixed-term training and project engagement and does not
              automatically constitute permanent full-time employment unless a separate Employment Offer Letter is issued.
            </p>

            <PageFooter settings={s} pageNum={1} totalPages={2} refId={displayRef} />
          </div>
        </ScaledA4Page>

        {/* INTERN PAGE 2 */}
        <ScaledA4Page>
          <div className="swld-pdf-page" style={pageShellStyle}>
            <LetterheadCompact settings={s} title="Internship Offer Letter" refId={displayRef} />

            <SectionHeading number="4" title="Terms, Conditions & Internship Policies" />

            <div style={{ marginBottom: 9 }}>
              <strong>4.1 Attendance, Timing &amp; Academic Leaves:</strong> Interns are expected to follow the assigned working schedule ({form.hoursPerWeek || "30 hours per week"}), attend daily stand-ups, and submit timely progress updates. Leave for university examinations or emergencies must be communicated to the mentor in advance.
            </div>
            <div style={{ marginBottom: 9 }}>
              <strong>4.2 Confidentiality &amp; Non-Disclosure (NDA):</strong> During and after the internship, you shall maintain strict confidentiality regarding all client information, source code, credentials, designs, pricing, business strategies, and internal documents. Unauthorized sharing or publishing is strictly prohibited.
            </div>
            <div style={{ marginBottom: 9 }}>
              <strong>4.3 Intellectual Property Ownership:</strong> All code, UI designs, documentation, content, repositories, and deliverables created during the internship for {s.companyName || "Smart Web Lens"} or its clients shall remain the sole intellectual property of the company.
            </div>
            <div style={{ marginBottom: 9 }}>
              <strong>4.4 Equipment &amp; Professional Conduct:</strong> You are required to arrange a reliable computer system and internet connection for assigned tasks (unless company equipment is issued). You must uphold respectful workplace behavior, avoid plagiarism, and comply with all security guidelines.
            </div>
            <div style={{ marginBottom: 9 }}>
              <strong>4.5 Completion Certificate Eligibility:</strong> The Internship Completion Certificate will be issued upon successful completion of the agreed duration ({form.duration || "3 Months"}), maintaining satisfactory attendance, submitting final project deliverables, and completing proper handover of credentials/repositories.
            </div>
            <div style={{ marginBottom: 12 }}>
              <strong>4.6 Discontinuation &amp; Termination:</strong> Either party may discontinue this internship by providing <strong>{form.noticePeriod || "7 days"}</strong> prior written notice. However, the company reserves the right to terminate immediately without notice in cases of misconduct, dishonesty, repeated absence, or confidentiality breach.
            </div>

            <SectionHeading number="5" title="Onboarding Documents Required" />
            <ul style={{ margin: "0 0 14px 18px", padding: 0, listStyleType: "disc" }}>
              <li style={{ marginBottom: 3 }}>Copy of Government ID Proof (Aadhaar Card / PAN Card) and College ID Card</li>
              <li style={{ marginBottom: 3 }}>Updated Resume and 1 recent passport-size photograph</li>
              {form.stipendType !== "Unpaid" && (
                <li style={{ marginBottom: 3 }}>Bank Account / UPI details for stipend disbursement</li>
              )}
              <li style={{ marginBottom: 3 }}>Signed copy of this Internship Offer Letter</li>
            </ul>

            <SectionHeading number="6" title="Offer Validity & Governing Law" />
            <p style={{ marginBottom: 10 }}>
              This offer remains valid until{" "}
              <strong>{form.offerValidUntil ? <OrdinalDate iso={form.offerValidUntil} /> : "7 days from the date of issue"}</strong>.
              Any disputes arising out of this engagement shall be governed by the laws of India, under the jurisdiction of courts in <strong>Patna, Bihar</strong>.
            </p>
            <p style={{ marginBottom: 18 }}>
              We look forward to welcoming you to <strong>{s.companyName || "Smart Web Lens"}</strong> and wish you a rewarding learning journey!
            </p>

            {/* Dual Signature + QR */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 32,
                marginTop: 12,
                padding: "16px 18px",
                borderRadius: 10,
                border: "1px solid #cbd5e1",
                background: "#f8fafc",
              }}
            >
              <div>
                <div style={{ fontSize: 10.5, fontWeight: 700, color: "#475569", marginBottom: 6 }}>
                  For {s.companyName || "Smart Web Lens"}
                </div>
                <div style={{ display: "flex", alignItems: "flex-end", gap: 14, minHeight: 54 }}>
                  <div style={{ flex: 1 }}>
                    {s.signatorySignature ? (
                      <img
                        src={s.signatorySignature}
                        alt={s.signatoryName || "Director Signature"}
                        className="swld-sig-img"
                        style={{ maxHeight: 48, maxWidth: 160, objectFit: "contain", display: "block", mixBlendMode: "multiply" }}
                      />
                    ) : (
                      <div style={{ fontFamily: "Georgia, serif", fontStyle: "italic", fontSize: 20, color: "#0b245b", fontWeight: 700 }}>
                        {s.signatoryName || "Director"}
                      </div>
                    )}
                    <div style={{ borderTop: "1.5px solid #0f172a", marginTop: 4, paddingTop: 4 }}>
                      <div style={{ fontWeight: 800, fontSize: 11.5, color: "#0b3d5c" }}>
                        {s.signatoryName || "Director"}
                      </div>
                      <div style={{ fontSize: 10, color: "#475569" }}>
                        {s.signatoryTitle || "Authorized Signatory"}
                      </div>
                    </div>
                  </div>
                  <OfferQr value={verifyUrl} size={66} />
                </div>
              </div>

              <div>
                <div style={{ fontSize: 10.5, fontWeight: 800, color: "#0b3d5c", marginBottom: 6 }}>
                  Intern Acceptance &amp; Declaration
                </div>
                <p style={{ fontSize: 9.8, color: "#475569", marginBottom: 16, lineHeight: 1.45 }}>
                  I have read, understood, and agree to abide by all internship terms, confidentiality obligations, and policies mentioned in this letter.
                </p>
                <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 10.5 }}>
                  <div style={{ borderBottom: "1px solid #334155", paddingBottom: 2, color: "#475569" }}>
                    Signature:
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                    <div style={{ borderBottom: "1px solid #334155", paddingBottom: 2 }}>
                      Name: <strong style={{ color: "#0f172a" }}>{form.name || ""}</strong>
                    </div>
                    <div style={{ borderBottom: "1px solid #334155", paddingBottom: 2, color: "#475569" }}>
                      Date:
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <PageFooter settings={s} pageNum={2} totalPages={2} refId={displayRef} />
          </div>
        </ScaledA4Page>
      </div>
    );
  }

  // ── FULL 3-PAGE EMPLOYEE OFFER LETTER (INDIAN IT CORPORATE STANDARD) ──
  const sal = computeSalaryBreakdown(form);
  const empType = form.employmentType || "Full-Time (Permanent)";
  const probationText = form.probationPeriod || "3 Months";
  const noticePost = form.noticePeriod || "30 Days";
  const noticeProb = form.probationNotice || "15 Days";
  const annualLeaves = form.annualLeaves || "12 Paid Leaves / year + Declared Public Holidays";
  const workHours = form.hoursPerWeek || "Monday – Saturday, 10:00 AM – 6:30 PM IST (45 hrs/week)";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      {/* EMPLOYEE PAGE 1: Offer Summary + Compensation / CTC Annexure */}
      <ScaledA4Page>
        <div className="swld-pdf-page" style={pageShellStyle}>
          <LetterheadFull settings={s} />

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 11, marginBottom: 14 }}>
            <span>
              <strong>Ref. No.:</strong>{" "}
              <span style={{ fontFamily: "ui-monospace, monospace", fontWeight: 700 }}>{displayRef}</span>
            </span>
            <span
              style={{
                padding: "3px 10px",
                borderRadius: 999,
                background: "#fee2e2",
                color: "#991b1b",
                fontSize: 9.5,
                fontWeight: 800,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
              }}
            >
              Confidential · Employment Offer
            </span>
            <span>
              <strong>Date:</strong> <OrdinalDate iso={form.issueDate} />
            </span>
          </div>

          <div style={{ background: "#f8fafc", border: "1px solid #cbd5e1", borderRadius: 8, padding: "11px 14px", marginBottom: 14, fontSize: 11 }}>
            <div style={{ fontSize: 9.5, fontWeight: 800, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 3 }}>
              Private &amp; Confidential — To
            </div>
            <div style={{ fontSize: 13.5, fontWeight: 800, color: "#0b3d5c" }}>
              {form.name || "Candidate Name"}
            </div>
            {form.candidateAddress && <div>{form.candidateAddress}</div>}
            <div style={{ color: "#475569", marginTop: 2 }}>
              {[form.email, form.phone].filter(Boolean).join(" · ") || "—"}
            </div>
          </div>

          <div style={{ fontSize: 13, fontWeight: 800, color: "#075b62", marginBottom: 10, textAlign: "center", textDecoration: "underline", textUnderlineOffset: "3px" }}>
            Subject: Offer of Employment — {form.designation || "Software Developer"}
          </div>

          <p style={{ marginBottom: 8 }}>
            Dear <strong>{form.name || "Candidate"}</strong>,
          </p>
          <p style={{ marginBottom: 12 }}>
            We are delighted to extend this formal offer of employment to you for the position of{" "}
            <strong>{form.designation || "Software Developer"}</strong> in the{" "}
            <strong>{form.department || "Engineering"}</strong> department at{" "}
            <strong>{s.companyName || "Smart Web Lens"}</strong>. Your experience and expertise in{" "}
            <strong>{form.skillArea || form.department || "software engineering"}</strong> impressed our
            team, and we are excited to welcome you on board on{" "}
            <strong><OrdinalDate iso={form.joinDate} /></strong>.
          </p>

          <SectionHeading number="1" title="Employment Summary" />
          <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 14 }}>
            <tbody>
              <tr>
                <td style={tdLabelStyle}>Designation</td>
                <td style={tdValStyle}>{form.designation || "Software Developer"}</td>
                <td style={tdLabelStyle}>Employee ID</td>
                <td style={{ ...tdValStyle, fontFamily: "ui-monospace, monospace", fontWeight: 700 }}>{form.empCode || "—"}</td>
              </tr>
              <tr>
                <td style={tdLabelStyle}>Department</td>
                <td style={tdValStyle}>{form.department || "Engineering"}</td>
                <td style={tdLabelStyle}>Employment Type</td>
                <td style={tdValStyle}>{empType}</td>
              </tr>
              <tr>
                <td style={tdLabelStyle}>Date of Joining</td>
                <td style={tdValStyle}><OrdinalDate iso={form.joinDate} /></td>
                <td style={tdLabelStyle}>Reporting To</td>
                <td style={tdValStyle}>{form.reportingManager || "Director / Team Lead"}</td>
              </tr>
              <tr>
                <td style={tdLabelStyle}>Work Location / Mode</td>
                <td style={tdValStyle}>{form.workMode || "Onsite · Patna, Bihar"}</td>
                <td style={tdLabelStyle}>Probation Period</td>
                <td style={tdValStyle}>{probationText}</td>
              </tr>
              <tr>
                <td style={tdLabelStyle}>Notice Period</td>
                <td style={tdValStyle}>{noticePost} (Probation: {noticeProb})</td>
                <td style={tdLabelStyle}>Offer Valid Until</td>
                <td style={tdValStyle}>
                  {form.offerValidUntil ? <OrdinalDate iso={form.offerValidUntil} /> : "7 Days from Issue"}
                </td>
              </tr>
            </tbody>
          </table>

          <SectionHeading number="2" title="Annexure A — Compensation & CTC Structure" />
          <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 10 }}>
            <thead>
              <tr>
                <th style={{ ...thStyle, width: "52%" }}>Salary Component</th>
                <th style={{ ...thStyle, width: "24%", textAlign: "right" }}>Monthly (INR)</th>
                <th style={{ ...thStyle, width: "24%", textAlign: "right" }}>Annual (INR)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{ ...tdValStyle, width: "52%" }}>Basic Salary</td>
                <td style={{ ...tdValStyle, width: "24%", textAlign: "right" }}>{formatINR(sal.basic)}</td>
                <td style={{ ...tdValStyle, width: "24%", textAlign: "right" }}>{formatINR(sal.basic * 12)}</td>
              </tr>
              <tr>
                <td style={{ ...tdValStyle, width: "52%", background: "#f8fafc" }}>House Rent Allowance (HRA)</td>
                <td style={{ ...tdValStyle, width: "24%", textAlign: "right", background: "#f8fafc" }}>{formatINR(sal.hra)}</td>
                <td style={{ ...tdValStyle, width: "24%", textAlign: "right", background: "#f8fafc" }}>{formatINR(sal.hra * 12)}</td>
              </tr>
              <tr>
                <td style={{ ...tdValStyle, width: "52%" }}>Special / Conveyance Allowance</td>
                <td style={{ ...tdValStyle, width: "24%", textAlign: "right" }}>{formatINR(sal.specialAllowance)}</td>
                <td style={{ ...tdValStyle, width: "24%", textAlign: "right" }}>{formatINR(sal.specialAllowance * 12)}</td>
              </tr>
              <tr>
                <td style={{ ...tdLabelStyle, width: "52%", color: "#0b3d5c" }}>Total Fixed Gross Salary (A)</td>
                <td style={{ ...tdLabelStyle, width: "24%", textAlign: "right", color: "#0b3d5c" }}>{formatINR(sal.monthlyGross)}</td>
                <td style={{ ...tdLabelStyle, width: "24%", textAlign: "right", color: "#0b3d5c" }}>{formatINR(sal.annualGross)}</td>
              </tr>
              {sal.employerPf > 0 && (
                <tr>
                  <td style={{ ...tdValStyle, width: "52%" }}>Employer Provident Fund / Statutory Contribution (B)</td>
                  <td style={{ ...tdValStyle, width: "24%", textAlign: "right" }}>{formatINR(sal.employerPf)}</td>
                  <td style={{ ...tdValStyle, width: "24%", textAlign: "right" }}>{formatINR(sal.annualPf)}</td>
                </tr>
              )}
              {sal.monthlyBonus > 0 && (
                <tr>
                  <td style={{ ...tdValStyle, width: "52%" }}>Performance Incentive / Variable Pay (C)</td>
                  <td style={{ ...tdValStyle, width: "24%", textAlign: "right" }}>{formatINR(sal.monthlyBonus)}</td>
                  <td style={{ ...tdValStyle, width: "24%", textAlign: "right" }}>{formatINR(sal.annualBonus)}</td>
                </tr>
              )}
              <tr>
                <td style={{ padding: "8px 10px", fontWeight: 900, fontSize: 11.5, color: "#ffffff", background: "#075b62", border: "1px solid #075b62" }}>
                  Total Cost to Company (CTC)
                </td>
                <td style={{ padding: "8px 10px", fontWeight: 900, fontSize: 11.5, color: "#ffffff", background: "#075b62", border: "1px solid #075b62", textAlign: "right" }}>
                  {formatINR(sal.totalMonthlyCtc)}
                </td>
                <td style={{ padding: "8px 10px", fontWeight: 900, fontSize: 11.5, color: "#ffffff", background: "#075b62", border: "1px solid #075b62", textAlign: "right" }}>
                  {formatINR(sal.totalAnnualCtc)}
                </td>
              </tr>
            </tbody>
          </table>

          <div style={{ fontSize: 9.9, color: "#475569", lineHeight: 1.5, background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 6, padding: "8px 11px", marginBottom: 12 }}>
            <strong>Compensation Notes:</strong> Salary is disbursed monthly via bank transfer between the <strong>5th and 7th</strong> of each following month. Statutory deductions (such as TDS, Professional Tax, PF/ESI where applicable) will be deducted as per Government of India regulations. {form.bonusNote ? `Additional Benefit/Incentive: ${form.bonusNote}` : "Variable incentives and annual salary revisions are governed by company appraisal policy and individual performance."}
          </div>

          <p style={{ fontSize: 10.6, color: "#334155" }}>
            Your compensation details are strictly confidential and should not be discussed with colleagues or external parties. Please review the attached Terms of Employment &amp; Company Policies on Pages 2 and 3 before signing acceptance.
          </p>

          <PageFooter settings={s} pageNum={1} totalPages={3} refId={displayRef} />
        </div>
      </ScaledA4Page>

      {/* EMPLOYEE PAGE 2: Roles, Working Hours, Leave, Probation, Appraisal & Separation */}
      <ScaledA4Page>
        <div className="swld-pdf-page" style={pageShellStyle}>
          <LetterheadCompact settings={s} title="Employment Offer Letter" refId={displayRef} />

          <SectionHeading number="3" title="Key Roles & Responsibilities" />
          <p style={{ marginBottom: 6 }}>
            In your capacity as <strong>{form.designation || "Software Developer"}</strong>, your core responsibilities include, but are not limited to:
          </p>
          <ul style={{ margin: "0 0 14px 18px", padding: 0, listStyleType: "disc" }}>
            {taskLines.map((line, i) => (
              <li key={i} style={{ marginBottom: 5 }}>
                {line}
              </li>
            ))}
          </ul>

          <SectionHeading number="4" title="Working Hours, Attendance & Leave Policy" />
          <div style={{ marginBottom: 8 }}>
            <strong>4.1 Working Hours:</strong> Standard schedule is <strong>{workHours}</strong>. Due to project deadlines or client time zones, reasonable flexibility may occasionally be requested with prior communication from your reporting manager.
          </div>
          <div style={{ marginBottom: 8 }}>
            <strong>4.2 Attendance &amp; Punctuality:</strong> Employees are required to log daily attendance through the official internal portal. Frequent unapproved absence or late arrivals may lead to loss of pay (LOP) or disciplinary action.
          </div>
          <div style={{ marginBottom: 12 }}>
            <strong>4.3 Leave Entitlement:</strong> You are eligible for <strong>{annualLeaves}</strong>, subject to prior approval for planned leaves and timely intimation for medical emergencies. Unapproved absences exceeding 5 consecutive working days may be treated as voluntary abandonment of employment.
          </div>

          <SectionHeading number="5" title="Probation, Confirmation & Performance Review" />
          <div style={{ marginBottom: 8 }}>
            <strong>5.1 Probation Period:</strong> You will initially serve a probation period of <strong>{probationText}</strong> from your date of joining. During this period, your technical delivery, reliability, communication, and cultural alignment will be evaluated.
          </div>
          <div style={{ marginBottom: 12 }}>
            <strong>5.2 Confirmation &amp; Extension:</strong> Upon satisfactory completion of probation, you will receive a formal written Confirmation Letter. The company reserves the right to extend the probation period by up to 3 additional months if performance benchmarks are not met.
          </div>

          <SectionHeading number="6" title="Appraisals, Increments & Tax Compliance" />
          <div style={{ marginBottom: 12 }}>
            Salary revisions, bonuses, and promotions are reviewed periodically based on individual performance, skill growth, client feedback, and company business outcomes. Each employee is solely responsible for filing personal income tax returns; the company will deduct TDS strictly as per applicable Indian tax laws.
          </div>

          <SectionHeading number="7" title="Notice Period, Separation & Full-and-Final Settlement" />
          <div style={{ marginBottom: 8 }}>
            <strong>7.1 Resignation Notice:</strong> Upon confirmation, either party may terminate employment by serving <strong>{noticePost}</strong> prior written notice (or salary in lieu thereof, strictly at the company&apos;s discretion). During probation, the notice period is <strong>{noticeProb}</strong>.
          </div>
          <div style={{ marginBottom: 8 }}>
            <strong>7.2 Immediate Termination for Cause:</strong> Notwithstanding the notice period, {s.companyName || "Smart Web Lens"} reserves the right to terminate employment immediately without notice or severance pay in cases of fraud, misconduct, insubordination, breach of NDA/IP, theft of company or client data, or furnishing falsified documents.
          </div>
          <div style={{ marginBottom: 12 }}>
            <strong>7.3 Handover &amp; Settlement:</strong> Relieving letter, experience certificate, and Full &amp; Final (F&amp;F) settlement will be processed within <strong>30–45 days</strong> after your last working day, subject to complete knowledge transfer, clearance of dues, and safe return of all company assets, access credentials, and repositories.
          </div>

          <SectionHeading number="8" title="Remote / Hybrid Work & System Compliance" />
          <p style={{ marginBottom: 10 }}>
            For approved remote or hybrid workdays, employees must maintain a reliable internet connection, secure device protection (strong passwords, updated OS, encrypted drives), and remain reachable during official working hours.
          </p>

          <PageFooter settings={s} pageNum={2} totalPages={3} refId={displayRef} />
        </div>
      </ScaledA4Page>

      {/* EMPLOYEE PAGE 3: NDA, IP, Non-Solicitation, Conduct, Checklist & Acceptance Signatures */}
      <ScaledA4Page>
        <div className="swld-pdf-page" style={pageShellStyle}>
          <LetterheadCompact settings={s} title="Employment Offer Letter" refId={displayRef} />

          <SectionHeading number="9" title="Confidentiality & Non-Disclosure (NDA)" />
          <p style={{ marginBottom: 9 }}>
            You shall hold in strictest confidence all proprietary and non-public information relating to {s.companyName || "Smart Web Lens"}, its clients, partners, and employees — including source code, API keys, credentials, pricing, contracts, business roadmaps, and customer databases. This obligation remains binding <strong>both during and indefinitely after</strong> your employment ends.
          </p>

          <SectionHeading number="10" title="Intellectual Property Ownership" />
          <p style={{ marginBottom: 9 }}>
            All software code, designs, architectures, graphics, written content, inventions, databases, and client deliverables created by you individually or jointly during the course of your employment (or using company resources) shall be the <strong>exclusive intellectual property of {s.companyName || "Smart Web Lens"}</strong> (or its respective client, as contracted). You agree to execute any documents required to confirm such ownership.
          </p>

          <SectionHeading number="11" title="Conflict of Interest, Exclusivity & Non-Solicitation" />
          <div style={{ marginBottom: 6 }}>
            <strong>11.1 Exclusive Employment:</strong> During your employment, you shall not engage in any competing business, freelance work with company clients, or dual employment without prior written approval from the Director.
          </div>
          <div style={{ marginBottom: 9 }}>
            <strong>11.2 Non-Solicitation:</strong> For a period of <strong>12 months</strong> following separation from {s.companyName || "Smart Web Lens"}, you shall not directly or indirectly solicit, divert, or poach any active client, prospect, employee, or intern of the company.
          </div>

          <SectionHeading number="12" title="Code of Conduct, Ethics & Background Verification" />
          <p style={{ marginBottom: 9 }}>
            We maintain a respectful, inclusive, and harassment-free workplace. All employees must adhere to our ethical standards, data privacy rules, and acceptable-use policies. This offer is contingent upon satisfactory verification of your identity, educational credentials, and prior employment records. Any misrepresentation may result in immediate withdrawal or termination of this offer.
          </p>

          <SectionHeading number="13" title="Company Assets & Exit Clearance" />
          <p style={{ marginBottom: 9 }}>
            Any laptop, hardware, access token, domain login, GitHub/cloud credential, or physical document entrusted to you remains the property of {s.companyName || "Smart Web Lens"} and must be returned immediately upon request or separation.
          </p>

          <SectionHeading number="14" title="Onboarding Document Checklist (Submit on Joining)" />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginBottom: 10, background: "#f8fafc", border: "1px solid #cbd5e1", borderRadius: 8, padding: "10px 14px", fontSize: 10.5 }}>
            <div>• Aadhaar Card &amp; PAN Card copies</div>
            <div>• Educational mark sheets &amp; degree certificates</div>
            <div>• 2 recent passport-size photographs</div>
            <div>• Cancelled cheque / Bank passbook copy</div>
            <div>• Prior experience / relieving letter (if applicable)</div>
            <div>• Last 3 months&apos; salary slips (if applicable)</div>
          </div>

          <SectionHeading number="15" title="Governing Law & Acceptance" />
          <p style={{ marginBottom: 14 }}>
            This letter constitutes the entire offer of employment and supersedes prior verbal discussions. It shall be governed by the laws of India with exclusive jurisdiction in the courts of <strong>Patna, Bihar</strong>. Please sign and return a copy by{" "}
            <strong>{form.offerValidUntil ? <OrdinalDate iso={form.offerValidUntil} /> : "within 7 days of issue"}</strong> to confirm your acceptance.
          </p>

          {/* Dual Signature + Verification QR */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 28,
              padding: "16px 18px",
              borderRadius: 10,
              border: "1px solid #cbd5e1",
              background: "#f8fafc",
            }}
          >
            <div>
              <div style={{ fontSize: 10.5, fontWeight: 700, color: "#475569", marginBottom: 6 }}>
                Sincerely, for {s.companyName || "Smart Web Lens"}
              </div>
              <div style={{ display: "flex", alignItems: "flex-end", gap: 12, minHeight: 58 }}>
                <div style={{ flex: 1 }}>
                  {s.signatorySignature ? (
                    <img
                      src={s.signatorySignature}
                      alt={s.signatoryName || "Director Signature"}
                      className="swld-sig-img"
                      style={{ maxHeight: 50, maxWidth: 160, objectFit: "contain", display: "block", mixBlendMode: "multiply" }}
                    />
                  ) : (
                    <div style={{ fontFamily: "Georgia, serif", fontStyle: "italic", fontSize: 20, color: "#0b245b", fontWeight: 700 }}>
                      {s.signatoryName || "Director"}
                    </div>
                  )}
                  <div style={{ borderTop: "1.5px solid #0f172a", marginTop: 4, paddingTop: 4 }}>
                    <div style={{ fontWeight: 800, fontSize: 11.5, color: "#0b3d5c" }}>
                      {s.signatoryName || "Director"}
                    </div>
                    <div style={{ fontSize: 10, color: "#475569" }}>
                      {s.signatoryTitle || "Authorized Signatory"}
                    </div>
                  </div>
                </div>
                <OfferQr value={verifyUrl} size={66} />
              </div>
            </div>

            <div>
              <div style={{ fontSize: 10.5, fontWeight: 800, color: "#0b3d5c", marginBottom: 5 }}>
                Candidate Acceptance &amp; Declaration
              </div>
              <p style={{ fontSize: 9.6, color: "#475569", marginBottom: 14, lineHeight: 1.42 }}>
                I have read, understood, and unconditionally accept the offer of employment, compensation structure (Annexure A), and all company policies stated herein.
              </p>
              <div style={{ display: "flex", flexDirection: "column", gap: 9, fontSize: 10.4 }}>
                <div style={{ borderBottom: "1px solid #334155", paddingBottom: 2, color: "#475569" }}>
                  Signature:
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  <div style={{ borderBottom: "1px solid #334155", paddingBottom: 2 }}>
                    Name: <strong style={{ color: "#0f172a" }}>{form.name || ""}</strong>
                  </div>
                  <div style={{ borderBottom: "1px solid #334155", paddingBottom: 2, color: "#475569" }}>
                    Date:
                  </div>
                </div>
                <div style={{ borderBottom: "1px solid #334155", paddingBottom: 2, color: "#475569" }}>
                  Place / Proposed Joining Date:
                </div>
              </div>
            </div>
          </div>

          <PageFooter settings={s} pageNum={3} totalPages={3} refId={displayRef} />
        </div>
      </ScaledA4Page>
    </div>
  );
}
