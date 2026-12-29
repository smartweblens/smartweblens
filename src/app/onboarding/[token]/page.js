"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Lock,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import {
  COMPANY_DEPARTMENTS,
  INTERN_TRACKS,
  compressImageToDataUrl,
  inferDepartmentFromRole,
  todayISO,
} from "@/lib/admin-store";

const PROJECT_TYPES = [
  "E-commerce Website",
  "Business Website",
  "Mobile App",
  "Logo & Branding",
  "SEO & Marketing",
  "Custom Software",
  "Web Design",
  "Maintenance",
  "Other",
];

const DEPARTMENTS = COMPANY_DEPARTMENTS;

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"];

export default function OnboardingPage() {
  const params = useParams();
  const token = String(params?.token || "");

  const [linkState, setLinkState] = useState("loading"); // loading | valid | used | expired | invalid | error
  const [kind, setKind] = useState("client"); // client | employee | intern
  const [expiresAt, setExpiresAt] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [imagePreview, setImagePreview] = useState("");
  const [imageName, setImageName] = useState("");

  const [clientForm, setClientForm] = useState({
    companyName: "",
    contactName: "",
    contactPhone: "",
    contactEmail: "",
    website: "",
    gstNumber: "",
    address: "",
    projectType: "Business Website",
    brandAssetLink: "",
  });

  const [personForm, setPersonForm] = useState({
    name: "",
    email: "",
    phone: "",
    bloodGroup: "O+",
    dob: "",
    joinDate: todayISO(),
    designation: "Web Developer",
    department: "Engineering",
    college: "",
    track: "Full Stack Developer Intern (MERN)",
    emergencyContact: "",
    address: "",
    resumeLink: "",
  });

  useEffect(() => {
    if (!token) return;
    let active = true;
    fetch(`/api/public/onboarding/${encodeURIComponent(token)}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!active) return;
        if (res.ok && data.ok) {
          const detectedKind = data.kind || "client";
          setKind(detectedKind);
          setExpiresAt(data.expiresAt || "");
          setLinkState("valid");
          if (data.label) {
            if (detectedKind === "client") {
              setClientForm((prev) => ({ ...prev, companyName: prev.companyName || data.label }));
            } else {
              setPersonForm((prev) => ({ ...prev, name: prev.name || data.label }));
            }
          }
        } else if (data.reason === "used" || data.reason === "expired" || data.reason === "invalid") {
          setLinkState(data.reason);
        } else {
          setLinkState("error");
        }
      })
      .catch(() => {
        if (active) setLinkState("error");
      });
    return () => {
      active = false;
    };
  }, [token]);

  const isClient = kind === "client";
  const isIntern = kind === "intern";

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg("");
    try {
      const mime = isClient ? "image/png" : "image/jpeg";
      const dataUrl = await compressImageToDataUrl(file, {
        maxW: isClient ? 520 : 380,
        maxH: isClient ? 520 : 380,
        mime,
        quality: isClient ? 0.88 : 0.82,
      });
      if (dataUrl.length > 640000) {
        const jpgUrl = await compressImageToDataUrl(file, {
          maxW: 400,
          maxH: 400,
          mime: "image/jpeg",
          quality: 0.76,
        });
        setImagePreview(jpgUrl);
      } else {
        setImagePreview(dataUrl);
      }
      setImageName(file.name);
    } catch (err) {
      setErrorMsg(err?.message || "Could not process image. Please try PNG or JPG.");
    }
    e.target.value = "";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg("");
    setSubmitting(true);

    const payload = isClient
      ? { ...clientForm, logoDataUrl: imagePreview }
      : { ...personForm, photo: imagePreview };

    try {
      const res = await fetch(`/api/public/onboarding/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        if (data.reason === "used" || data.reason === "expired") {
          setLinkState(data.reason);
        } else {
          setErrorMsg(data.error || "Could not submit form. Please check your details.");
        }
        return;
      }
      setSubmitted(true);
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const expiryLabel = expiresAt
    ? new Date(expiresAt).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "";

  const headerTag = isClient
    ? "Secure Client Onboarding Form"
    : isIntern
    ? "Secure Intern Onboarding Form"
    : "Secure Employee Onboarding Form";

  const welcomeTitle = isClient
    ? "Welcome to SmartWebLens 👋"
    : isIntern
    ? "Intern Onboarding — SmartWebLens"
    : "Employee Onboarding — SmartWebLens";

  const welcomeSub = isClient
    ? "Please share your basic company details — it takes less than a minute."
    : isIntern
    ? "Please fill in your basic details for your internship profile and ID card."
    : "Please fill in your basic details for your employee profile and ID card.";

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "linear-gradient(160deg, #e9f7f5 0%, #f8fbfb 50%, #edf5f7 100%)",
        padding: "36px 16px 60px",
        fontFamily: "var(--font-body), Inter, system-ui, sans-serif",
        color: "#102033",
      }}
    >
      <div style={{ maxWidth: 660, margin: "0 auto" }}>
        {/* Header Brand */}
        <div style={{ textAlign: "center", marginBottom: 24 }}>
          <img
            src="/swl2.PNG?v=3"
            alt="Smart Web Lens"
            style={{ height: 52, width: "auto", margin: "0 auto 10px", display: "block", objectFit: "contain" }}
          />
          <div style={{ fontSize: 12.5, fontWeight: 700, color: "#075b62", letterSpacing: "0.08em", textTransform: "uppercase" }}>
            {headerTag}
          </div>
        </div>

        {/* Main Card */}
        <div
          style={{
            background: "#ffffff",
            borderRadius: 22,
            border: "1px solid rgba(7, 91, 98, 0.1)",
            boxShadow: "0 20px 50px rgba(7, 91, 98, 0.08)",
            padding: "32px 28px",
          }}
        >
          {linkState === "loading" && (
            <div style={{ textAlign: "center", padding: "36px 12px", color: "#536174" }}>
              Verifying your secure link...
            </div>
          )}

          {(linkState === "invalid" || linkState === "error") && (
            <div style={{ textAlign: "center", padding: "28px 12px" }}>
              <AlertCircle size={42} color="#dc2626" style={{ margin: "0 auto 12px" }} />
              <h1 style={{ fontSize: 22, fontWeight: 800, color: "#0f172a", margin: "0 0 8px" }}>
                Invalid Onboarding Link
              </h1>
              <p style={{ fontSize: 14, color: "#475569", lineHeight: 1.6, margin: 0 }}>
                This link is invalid or has been removed. Please request a new link from the SmartWebLens team (WhatsApp: +91 70701 74487).
              </p>
            </div>
          )}

          {linkState === "used" && !submitted && (
            <div style={{ textAlign: "center", padding: "28px 12px" }}>
              <Lock size={42} color="#075b62" style={{ margin: "0 auto 12px" }} />
              <h1 style={{ fontSize: 22, fontWeight: 800, color: "#0f172a", margin: "0 0 8px" }}>
                Form Already Submitted
              </h1>
              <p style={{ fontSize: 14, color: "#475569", lineHeight: 1.6, margin: 0 }}>
                For security, this one-time link has already been used. To share any updates, please message us on WhatsApp at <strong>+91 70701 74487</strong>.
              </p>
            </div>
          )}

          {linkState === "expired" && !submitted && (
            <div style={{ textAlign: "center", padding: "28px 12px" }}>
              <Clock size={42} color="#d97706" style={{ margin: "0 auto 12px" }} />
              <h1 style={{ fontSize: 22, fontWeight: 800, color: "#0f172a", margin: "0 0 8px" }}>
                Link Expired
              </h1>
              <p style={{ fontSize: 14, color: "#475569", lineHeight: 1.6, margin: 0 }}>
                This link expired after its 7-day validity period. Please contact the SmartWebLens team for a fresh link (+91 70701 74487).
              </p>
            </div>
          )}

          {submitted && (
            <div style={{ textAlign: "center", padding: "28px 12px" }}>
              <CheckCircle2 size={48} color="#059669" style={{ margin: "0 auto 14px" }} />
              <h1 style={{ fontSize: 24, fontWeight: 800, color: "#0f172a", margin: "0 0 10px" }}>
                Thank You! Details Received
              </h1>
              <p style={{ fontSize: 14.5, color: "#475569", lineHeight: 1.65, maxWidth: 460, margin: "0 auto 18px" }}>
                {isClient
                  ? "Your company details have been safely submitted to the SmartWebLens team. We will review them and get in touch shortly."
                  : "Your onboarding details have been submitted and your account is now active. The SmartWebLens team will share your login credentials shortly."}
              </p>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "8px 16px",
                  borderRadius: 9999,
                  background: "#ecfdf5",
                  color: "#065f46",
                  fontSize: 12.5,
                  fontWeight: 700,
                }}
              >
                <ShieldCheck size={15} /> Link safely closed (One-time use)
              </div>
            </div>
          )}

          {linkState === "valid" && !submitted && (
            <>
              <div style={{ marginBottom: 22, borderBottom: "1px solid #e2e8f0", paddingBottom: 16 }}>
                <h1 style={{ fontSize: 22, fontWeight: 800, color: "#0f172a", margin: "0 0 6px" }}>
                  {welcomeTitle}
                </h1>
                <p style={{ fontSize: 13.5, color: "#475569", margin: 0, lineHeight: 1.55 }}>
                  {welcomeSub}
                </p>
                <div
                  style={{
                    marginTop: 10,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    fontSize: 12,
                    fontWeight: 600,
                    color: "#075b62",
                    background: "#e6f7f5",
                    padding: "4px 10px",
                    borderRadius: 9999,
                  }}
                >
                  <ShieldCheck size={13} />
                  One-time secure link{expiryLabel ? ` · Valid till ${expiryLabel}` : ""}
                </div>
              </div>

              <form onSubmit={handleSubmit} style={{ display: "grid", gap: 15 }}>
                {isClient ? (
                  <>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 14 }}>
                      <label style={labelStyle}>
                        <span>Company / Business Name <strong style={{ color: "#dc2626" }}>*</strong></span>
                        <input
                          type="text"
                          required
                          style={inputStyle}
                          placeholder="e.g. Acme Retail Pvt Ltd"
                          value={clientForm.companyName}
                          onChange={(e) => setClientForm({ ...clientForm, companyName: e.target.value })}
                        />
                      </label>
                      <label style={labelStyle}>
                        <span>Contact Person Name <strong style={{ color: "#dc2626" }}>*</strong></span>
                        <input
                          type="text"
                          required
                          style={inputStyle}
                          placeholder="e.g. Rajesh Sharma"
                          value={clientForm.contactName}
                          onChange={(e) => setClientForm({ ...clientForm, contactName: e.target.value })}
                        />
                      </label>
                      <label style={labelStyle}>
                        <span>Phone / WhatsApp Number <strong style={{ color: "#dc2626" }}>*</strong></span>
                        <input
                          type="tel"
                          required
                          style={inputStyle}
                          placeholder="e.g. 9876543210"
                          value={clientForm.contactPhone}
                          onChange={(e) => setClientForm({ ...clientForm, contactPhone: e.target.value })}
                        />
                      </label>
                      <label style={labelStyle}>
                        <span>Email Address <strong style={{ color: "#dc2626" }}>*</strong></span>
                        <input
                          type="email"
                          required
                          style={inputStyle}
                          placeholder="you@company.com"
                          value={clientForm.contactEmail}
                          onChange={(e) => setClientForm({ ...clientForm, contactEmail: e.target.value })}
                        />
                      </label>
                      <label style={labelStyle}>
                        <span>Website / Domain URL (Optional)</span>
                        <input
                          type="text"
                          style={inputStyle}
                          placeholder="https://yourcompany.com"
                          value={clientForm.website}
                          onChange={(e) => setClientForm({ ...clientForm, website: e.target.value })}
                        />
                      </label>
                      <label style={labelStyle}>
                        <span>Service / Project Type</span>
                        <select
                          style={inputStyle}
                          value={clientForm.projectType}
                          onChange={(e) => setClientForm({ ...clientForm, projectType: e.target.value })}
                        >
                          {PROJECT_TYPES.map((t) => (
                            <option key={t} value={t}>{t}</option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 14 }}>
                      <label style={labelStyle}>
                        <span>GST Number (Optional — for Invoice)</span>
                        <input
                          type="text"
                          style={{ ...inputStyle, textTransform: "uppercase" }}
                          placeholder="e.g. 10AAAAA0000A1Z5"
                          value={clientForm.gstNumber}
                          onChange={(e) => setClientForm({ ...clientForm, gstNumber: e.target.value })}
                        />
                      </label>
                      <label style={labelStyle}>
                        <span>Brand Assets Drive Link (Optional)</span>
                        <input
                          type="text"
                          style={inputStyle}
                          placeholder="https://drive.google.com/..."
                          value={clientForm.brandAssetLink}
                          onChange={(e) => setClientForm({ ...clientForm, brandAssetLink: e.target.value })}
                        />
                      </label>
                    </div>

                    <label style={labelStyle}>
                      <span>Business Address (Optional — for Invoice)</span>
                      <textarea
                        rows={2}
                        style={{ ...inputStyle, resize: "vertical", minHeight: 68 }}
                        placeholder="Full office / billing address with pincode"
                        value={clientForm.address}
                        onChange={(e) => setClientForm({ ...clientForm, address: e.target.value })}
                      />
                    </label>
                  </>
                ) : (
                  <>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 14 }}>
                      <label style={labelStyle}>
                        <span>Full Name <strong style={{ color: "#dc2626" }}>*</strong></span>
                        <input
                          type="text"
                          required
                          style={inputStyle}
                          placeholder="e.g. Priya Verma"
                          value={personForm.name}
                          onChange={(e) => setPersonForm({ ...personForm, name: e.target.value })}
                        />
                      </label>
                      <label style={labelStyle}>
                        <span>Email Address <strong style={{ color: "#dc2626" }}>*</strong></span>
                        <input
                          type="email"
                          required
                          style={inputStyle}
                          placeholder="you@example.com"
                          value={personForm.email}
                          onChange={(e) => setPersonForm({ ...personForm, email: e.target.value })}
                        />
                      </label>
                      <label style={labelStyle}>
                        <span>Phone / WhatsApp Number <strong style={{ color: "#dc2626" }}>*</strong></span>
                        <input
                          type="tel"
                          required
                          style={inputStyle}
                          placeholder="e.g. 9876543210"
                          value={personForm.phone}
                          onChange={(e) => setPersonForm({ ...personForm, phone: e.target.value })}
                        />
                      </label>
                      <label style={labelStyle}>
                        <span>Blood Group (for ID Card)</span>
                        <select
                          style={inputStyle}
                          value={personForm.bloodGroup}
                          onChange={(e) => setPersonForm({ ...personForm, bloodGroup: e.target.value })}
                        >
                          {BLOOD_GROUPS.map((bg) => (
                            <option key={bg} value={bg}>{bg}</option>
                          ))}
                        </select>
                      </label>
                      <label style={labelStyle}>
                        <span>Date of Birth (DOB)</span>
                        <input
                          type="date"
                          style={inputStyle}
                          value={personForm.dob || ""}
                          onChange={(e) => setPersonForm({ ...personForm, dob: e.target.value })}
                        />
                      </label>

                      {isIntern ? (
                        <>
                          <label style={labelStyle}>
                            <span>College / University</span>
                            <input
                              type="text"
                              style={inputStyle}
                              placeholder="e.g. NIT Patna"
                              value={personForm.college}
                              onChange={(e) => setPersonForm({ ...personForm, college: e.target.value })}
                            />
                          </label>
                          <label style={labelStyle}>
                            <span>Internship Track</span>
                            <select
                              style={inputStyle}
                              value={personForm.track}
                              onChange={(e) =>
                                setPersonForm({
                                  ...personForm,
                                  track: e.target.value,
                                  department: inferDepartmentFromRole(e.target.value),
                                })
                              }
                            >
                              {INTERN_TRACKS.map((tr) => (
                                <option key={tr} value={tr}>{tr}</option>
                              ))}
                            </select>
                          </label>
                        </>
                      ) : (
                        <>
                          <label style={labelStyle}>
                            <span>Role / Designation</span>
                            <input
                              type="text"
                              style={inputStyle}
                              placeholder="e.g. Full Stack Developer"
                              value={personForm.designation}
                              onChange={(e) => setPersonForm({ ...personForm, designation: e.target.value })}
                            />
                          </label>
                          <label style={labelStyle}>
                            <span>Department</span>
                            <select
                              style={inputStyle}
                              value={personForm.department}
                              onChange={(e) => setPersonForm({ ...personForm, department: e.target.value })}
                            >
                              {DEPARTMENTS.map((d) => (
                                <option key={d} value={d}>{d}</option>
                              ))}
                            </select>
                          </label>
                        </>
                      )}

                      <label style={labelStyle}>
                        <span>{isIntern ? "Start Date" : "Joining Date"}</span>
                        <input
                          type="date"
                          style={inputStyle}
                          value={personForm.joinDate}
                          onChange={(e) => setPersonForm({ ...personForm, joinDate: e.target.value })}
                        />
                      </label>
                      <label style={labelStyle}>
                        <span>Emergency Contact Number</span>
                        <input
                          type="tel"
                          style={inputStyle}
                          placeholder="Parent / Guardian phone"
                          value={personForm.emergencyContact}
                          onChange={(e) => setPersonForm({ ...personForm, emergencyContact: e.target.value })}
                        />
                      </label>
                    </div>

                    <label style={labelStyle}>
                      <span>Resume / Portfolio / Drive Link (Optional)</span>
                      <input
                        type="text"
                        style={inputStyle}
                        placeholder="https://drive.google.com/..."
                        value={personForm.resumeLink}
                        onChange={(e) => setPersonForm({ ...personForm, resumeLink: e.target.value })}
                      />
                    </label>

                    <label style={labelStyle}>
                      <span>Full Residential Address</span>
                      <textarea
                        rows={2}
                        style={{ ...inputStyle, resize: "vertical", minHeight: 68 }}
                        placeholder="City, State & Pincode"
                        value={personForm.address}
                        onChange={(e) => setPersonForm({ ...personForm, address: e.target.value })}
                      />
                    </label>
                  </>
                )}

                {/* Image Upload (Logo for Client / ID Photo for Employee & Intern) */}
                <div style={labelStyle}>
                  <span>
                    {isClient
                      ? "Logo / Brand Asset Upload (Optional — PNG, JPG, WEBP)"
                      : "Passport / ID Card Photo Upload (PNG, JPG, WEBP)"}
                  </span>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      flexWrap: "wrap",
                      padding: 12,
                      borderRadius: 12,
                      border: "1px dashed #94a3b8",
                      background: "#f8fafc",
                    }}
                  >
                    {imagePreview ? (
                      <img
                        src={imagePreview}
                        alt={isClient ? "Uploaded logo" : "Uploaded photo"}
                        style={{
                          width: 56,
                          height: 56,
                          objectFit: isClient ? "contain" : "cover",
                          borderRadius: isClient ? 8 : "50%",
                          background: "#ffffff",
                          border: "1px solid #e2e8f0",
                          padding: isClient ? 4 : 0,
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          width: 52,
                          height: 52,
                          borderRadius: isClient ? 8 : "50%",
                          background: "#e6f7f5",
                          color: "#075b62",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Upload size={20} />
                      </div>
                    )}
                    <div style={{ flex: 1, minWidth: 160 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: "#1e293b" }}>
                        {imageName || (isClient ? "Upload your company logo" : "Upload your clear face photo for ID card")}
                      </div>
                      <div style={{ fontSize: 11.5, color: "#64748b" }}>
                        Auto-optimized for fast upload
                      </div>
                    </div>
                    <label
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        padding: "8px 14px",
                        borderRadius: 9,
                        background: "#075b62",
                        color: "#ffffff",
                        fontSize: 12.5,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      <Upload size={13} /> {imagePreview ? "Change" : "Choose File"}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        style={{ display: "none" }}
                        onChange={handleImageUpload}
                      />
                    </label>
                    {imagePreview && (
                      <button
                        type="button"
                        onClick={() => {
                          setImagePreview("");
                          setImageName("");
                        }}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          padding: 8,
                          borderRadius: 9,
                          background: "#fee2e2",
                          color: "#dc2626",
                          border: "none",
                          cursor: "pointer",
                        }}
                        aria-label="Remove image"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>

                {errorMsg && (
                  <div
                    style={{
                      padding: "10px 14px",
                      borderRadius: 10,
                      background: "#fef2f2",
                      border: "1px solid #fecaca",
                      color: "#b91c1c",
                      fontSize: 13,
                      fontWeight: 600,
                    }}
                  >
                    {errorMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  style={{
                    marginTop: 6,
                    width: "100%",
                    padding: "13px 20px",
                    borderRadius: 12,
                    border: "none",
                    background: "linear-gradient(135deg, #009f91 0%, #075b62 100%)",
                    color: "#ffffff",
                    fontSize: 15,
                    fontWeight: 800,
                    cursor: submitting ? "wait" : "pointer",
                    opacity: submitting ? 0.78 : 1,
                    boxShadow: "0 10px 24px rgba(0, 159, 145, 0.25)",
                  }}
                >
                  {submitting
                    ? "Submitting Details..."
                    : isClient
                    ? "Submit Company Details"
                    : `Submit ${isIntern ? "Intern" : "Employee"} Details`}
                </button>
              </form>
            </>
          )}
        </div>

        <div style={{ textAlign: "center", fontSize: 12, color: "#64748b", marginTop: 18 }}>
          Powered by <strong>SmartWebLens</strong> · smartweblens.in
        </div>
      </div>
    </div>
  );
}

const labelStyle = {
  display: "flex",
  flexDirection: "column",
  gap: 6,
  fontSize: 12.5,
  fontWeight: 700,
  color: "#334155",
};

const inputStyle = {
  width: "100%",
  padding: "10px 12px",
  borderRadius: 10,
  border: "1px solid #cbd5e1",
  background: "#f8fafc",
  color: "#0f172a",
  fontSize: 13.5,
  outline: "none",
  boxSizing: "border-box",
  fontFamily: "inherit",
};
