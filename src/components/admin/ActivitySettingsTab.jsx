"use client";

import React, { useEffect, useState } from "react";
import { Download, Upload, RotateCcw, Save, Trash2, ShieldAlert, PenTool, KeyRound, Mail, CheckCircle2, Lock } from "lucide-react";
import {
  DEFAULT_ADMIN_STATE,
  compressImageToDataUrl,
  formatDate,
  formatTime,
  updateAdminDB,
  writeAdminDB,
} from "@/lib/admin-store";

export function ActivityTab({ db, session, notify }) {
  const [filter, setFilter] = useState("All");
  const types = ["All", "Auth", "Lead", "Blog", "Employee", "Intern", "Document", "Chat", "Notice", "Reminder", "Payroll", "Work"];

  const logs = (db.activity || []).filter(
    (a) => filter === "All" || a.type === filter
  );

  const clearLogs = () => {
    updateAdminDB((prev) => ({ ...prev, activity: [] }));
    notify("Activity log cleared");
  };

  return (
    <div className="swld-card">
      <div className="swld-card-head">
        <div>
          <div className="swld-card-title">Audit Trail & Activity Log</div>
          <div className="swld-card-sub">Every login, document issue, lead, blog post, and payroll action is recorded.</div>
        </div>
        {session?.userType === "admin" && (
          <button type="button" className="swld-btn swld-btn-danger swld-btn-sm" onClick={clearLogs}>
            <Trash2 size={13} /> Clear Log
          </button>
        )}
      </div>

      <div className="swld-toolbar">
        <div className="swld-tabs">
          {types.slice(0, 8).map((t) => (
            <button key={t} type="button" className={`swld-tab ${filter === t ? "active" : ""}`} onClick={() => setFilter(t)}>
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="swld-table-wrap">
        <table className="swld-table">
          <thead>
            <tr>
              <th>Type</th>
              <th>Actor</th>
              <th>Event</th>
              <th>Time</th>
            </tr>
          </thead>
          <tbody>
            {logs.length === 0 ? (
              <tr>
                <td colSpan={4} style={{ textAlign: "center", color: "var(--d-subtle)", padding: 24 }}>
                  No activity entries found.
                </td>
              </tr>
            ) : (
              logs.map((a) => (
                <tr key={a.id}>
                  <td><span className="swld-badge swld-badge-teal">{a.type}</span></td>
                  <td style={{ fontWeight: 700, color: "var(--d-heading)" }}>{a.actor}</td>
                  <td>{a.message}</td>
                  <td style={{ whiteSpace: "nowrap", fontSize: 12 }}>
                    {formatDate(a.createdAt)} · {formatTime(a.createdAt)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function SettingsTab({ db, session, notify }) {
  const [form, setForm] = useState(db.settings || DEFAULT_ADMIN_STATE.settings);

  // Super Admin Email OTP state (login email is fixed and DB-only)
  const fixedAdminEmail = db.settings?.adminEmail || "admin@smartweblens.in";
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [otpStep, setOtpStep] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpMaskedEmail, setOtpMaskedEmail] = useState("");
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpError, setOtpError] = useState("");

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const t = setTimeout(() => setOtpCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [otpCooldown]);

  const saveSettings = (e) => {
    e.preventDefault();
    const safeBranding = { ...form };
    delete safeBranding.adminPassword;
    delete safeBranding.adminEmail;
    updateAdminDB(
      (prev) => ({ ...prev, settings: { ...prev.settings, ...safeBranding } }),
      { actor: session?.name, type: "System", message: "Updated company branding & signature settings." }
    );
    notify("Settings saved! Certificates, offer letters & ID cards updated.");
  };

  const handleRequestOtp = async () => {
    setOtpError("");
    if (!newPassword || newPassword.length < 8) {
      setOtpError("New password must be at least 8 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setOtpError("New password and confirm password do not match.");
      return;
    }

    setOtpBusy(true);
    try {
      const res = await fetch("/api/admin/password-otp/request", {
        method: "POST",
        credentials: "same-origin",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        setOtpError(data?.error || "Failed to send OTP email.");
        return;
      }
      setOtpMaskedEmail(data.maskedEmail || "your admin email");
      setOtpCooldown(data.cooldownSeconds || 60);
      setOtpStep(true);
      setOtpCode("");
      notify(`OTP sent to ${data.maskedEmail || "your admin email"}`);
    } catch {
      setOtpError("Network error while sending OTP.");
    } finally {
      setOtpBusy(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setOtpError("");
    const cleanOtp = otpCode.replace(/\D/g, "").trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setOtpError("Please enter the 6-digit OTP code.");
      return;
    }

    setOtpBusy(true);
    try {
      const res = await fetch("/api/admin/password-otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          otp: cleanOtp,
          newPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        setOtpError(data?.error || "OTP verification failed.");
        return;
      }
      setOtpStep(false);
      setOtpCode("");
      setNewPassword("");
      setConfirmPassword("");
      notify("Super Admin password updated securely via Email OTP!");
    } catch {
      setOtpError("Network error while verifying OTP.");
    } finally {
      setOtpBusy(false);
    }
  };

  const exportBackup = () => {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `smartweblens-admin-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify("Backup JSON downloaded!");
  };

  const importBackup = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        writeAdminDB({ ...DEFAULT_ADMIN_STATE, ...parsed });
        notify("Backup restored successfully!");
      } catch {
        notify("Invalid JSON backup file");
      }
    };
    reader.readAsText(file);
  };

  const resetDemo = () => {
    writeAdminDB(DEFAULT_ADMIN_STATE);
    setForm(DEFAULT_ADMIN_STATE.settings);
    notify("Workspace reset to default demo data");
  };

  return (
    <div className="swld-grid-split">
      <div className="swld-card">
        <div className="swld-card-head">
          <div>
            <div className="swld-card-title">Branding & Super Admin Credentials</div>
            <div className="swld-card-sub">Automatically syncs across Certificates, Offer Letters, ID Cards, and Salary Slips.</div>
          </div>
        </div>
        <form onSubmit={saveSettings}>
          <div className="swld-form-grid">
            <div className="swld-field">
              <label className="swld-label">Company Name</label>
              <input className="swld-input" value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} />
            </div>
            <div className="swld-field">
              <label className="swld-label">Website</label>
              <input className="swld-input" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} />
            </div>
            <div className="swld-field">
              <label className="swld-label">Official Email</label>
              <input className="swld-input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="swld-field">
              <label className="swld-label">Phone</label>
              <input className="swld-input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="swld-field swld-col-span-2">
              <label className="swld-label">Office Address</label>
              <input className="swld-input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </div>

            <div className="swld-field swld-col-span-2" style={{ marginTop: 6, paddingTop: 14, borderTop: "1px solid var(--d-border)" }}>
              <div style={{ fontSize: 12.5, fontWeight: 800, color: "var(--d-heading)", marginBottom: 2 }}>
                Company Legal &amp; Statutory Registrations
              </div>
              <div style={{ fontSize: 11.5, color: "var(--d-muted)" }}>
                Only filled fields appear on Salary Slips &amp; official headers. Note: GST does not apply to employee salaries; GSTIN is optional company header info.
              </div>
            </div>
            <div className="swld-field">
              <label className="swld-label">CIN (Corporate Identity No.)</label>
              <input className="swld-input" placeholder="e.g. U72900BR2024PTC000000" value={form.cin || ""} onChange={(e) => setForm({ ...form, cin: e.target.value })} style={{ fontFamily: "ui-monospace, monospace" }} />
            </div>
            <div className="swld-field">
              <label className="swld-label">GSTIN (Optional)</label>
              <input className="swld-input" placeholder="e.g. 10AAAAA0000A1Z5" value={form.gstin || ""} onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })} style={{ fontFamily: "ui-monospace, monospace" }} />
            </div>
            <div className="swld-field">
              <label className="swld-label">Company PAN</label>
              <input className="swld-input" placeholder="e.g. AABCS1234A" value={form.companyPan || ""} onChange={(e) => setForm({ ...form, companyPan: e.target.value.toUpperCase() })} style={{ fontFamily: "ui-monospace, monospace" }} />
            </div>
            <div className="swld-field">
              <label className="swld-label">TAN (TDS Deduction No.)</label>
              <input className="swld-input" placeholder="e.g. PTNS12345A" value={form.tan || ""} onChange={(e) => setForm({ ...form, tan: e.target.value.toUpperCase() })} style={{ fontFamily: "ui-monospace, monospace" }} />
            </div>
            <div className="swld-field">
              <label className="swld-label">PF Establishment Code</label>
              <input className="swld-input" placeholder="e.g. BRPAT0012345000" value={form.pfCode || ""} onChange={(e) => setForm({ ...form, pfCode: e.target.value.toUpperCase() })} style={{ fontFamily: "ui-monospace, monospace" }} />
            </div>
            <div className="swld-field">
              <label className="swld-label">ESIC Employer Code</label>
              <input className="swld-input" placeholder="e.g. 42000123450001001" value={form.esicCode || ""} onChange={(e) => setForm({ ...form, esicCode: e.target.value })} style={{ fontFamily: "ui-monospace, monospace" }} />
            </div>
            <div className="swld-field swld-col-span-2">
              <label className="swld-label">MSME / Udyam Registration No.</label>
              <input className="swld-input" placeholder="e.g. UDYAM-BR-26-0000000" value={form.udyamNo || ""} onChange={(e) => setForm({ ...form, udyamNo: e.target.value.toUpperCase() })} style={{ fontFamily: "ui-monospace, monospace" }} />
            </div>

            <div className="swld-field swld-col-span-2" style={{ marginTop: 6, paddingTop: 14, borderTop: "1px solid var(--d-border)" }}>
              <div style={{ fontSize: 12.5, fontWeight: 800, color: "var(--d-heading)", marginBottom: 2 }}>
                Attendance-Based Payroll Policy
              </div>
              <div style={{ fontSize: 11.5, color: "var(--d-muted)" }}>
                Used to automatically calculate Per-Day Rate and LOP (Loss of Pay) deductions from Attendance.
              </div>
            </div>
            <div className="swld-field">
              <label className="swld-label">Per-Day Salary Divisor</label>
              <select
                className="swld-select"
                value={form.payrollBasis || "calendar"}
                onChange={(e) => setForm({ ...form, payrollBasis: e.target.value })}
              >
                <option value="calendar">Actual Calendar Days (28/29/30/31 — IT Standard)</option>
                <option value="fixed30">Fixed 30 Days Basis</option>
                <option value="working26">26 Working Days Basis</option>
              </select>
            </div>
            <div className="swld-field" style={{ justifyContent: "center" }}>
              <label style={{ display: "inline-flex", alignItems: "center", gap: 8, cursor: "pointer", fontSize: 12.5, fontWeight: 600, marginTop: 16 }}>
                <input
                  type="checkbox"
                  checked={form.leaveIsPaid !== false}
                  onChange={(e) => setForm({ ...form, leaveIsPaid: e.target.checked })}
                />
                <span>Treat &ldquo;Leave&rdquo; as Paid Leave (0 LOP)</span>
              </label>
            </div>

            <div className="swld-field">
              <label className="swld-label">Signatory Name</label>
              <input className="swld-input" value={form.signatoryName} onChange={(e) => setForm({ ...form, signatoryName: e.target.value })} />
            </div>
            <div className="swld-field">
              <label className="swld-label">Signatory Title</label>
              <input className="swld-input" value={form.signatoryTitle} onChange={(e) => setForm({ ...form, signatoryTitle: e.target.value })} />
            </div>
            <div className="swld-field swld-col-span-2">
              <label className="swld-label">
                <PenTool size={12} style={{ display: "inline", marginRight: 5 }} />
                Director Signature Image (appears automatically on Certificate, Offer Letter, ID Card &amp; Salary Slip)
              </label>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                  flexWrap: "wrap",
                  padding: "12px 14px",
                  borderRadius: 12,
                  border: "1px dashed var(--d-border-strong)",
                  background: "var(--d-soft)",
                }}
              >
                {form.signatorySignature ? (
                  <div
                    style={{
                      background: "#ffffff",
                      padding: "6px 12px",
                      borderRadius: 8,
                      border: "1px solid #cbd5e1",
                    }}
                  >
                    <img
                      src={form.signatorySignature}
                      alt="Director Signature"
                      className="swld-sig-img"
                    />
                  </div>
                ) : (
                  <span style={{ fontSize: 12.5, color: "var(--d-subtle)" }}>
                    No signature uploaded yet (PNG transparent recommended)
                  </span>
                )}
                <div style={{ display: "flex", gap: 8, marginLeft: "auto" }}>
                  <label className="swld-btn swld-btn-ghost swld-btn-sm" style={{ cursor: "pointer" }}>
                    <Upload size={13} /> {form.signatorySignature ? "Change" : "Upload Signature"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      style={{ display: "none" }}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const dataUrl = await compressImageToDataUrl(file, {
                            maxW: 420,
                            maxH: 140,
                            mime: "image/png",
                          });
                          setForm((prev) => ({ ...prev, signatorySignature: dataUrl }));
                          notify("Signature ready — click Save Settings to apply everywhere!");
                        } catch (err) {
                          notify(err?.message || "Failed to load signature");
                        }
                        e.target.value = "";
                      }}
                    />
                  </label>
                  {form.signatorySignature && (
                    <button
                      type="button"
                      className="swld-btn swld-btn-danger swld-btn-sm"
                      onClick={() => setForm((prev) => ({ ...prev, signatorySignature: "" }))}
                    >
                      <Trash2 size={13} /> Remove
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
          <div style={{ marginTop: 18 }}>
            <button type="submit" className="swld-btn swld-btn-primary">
              <Save size={15} /> Save Settings
            </button>
          </div>
        </form>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {session?.userType === "admin" && (
          <div className="swld-card">
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
              <KeyRound size={17} style={{ color: "var(--d-heading)" }} />
              <div className="swld-card-title">Super Admin Security (Email OTP)</div>
            </div>
            <p style={{ fontSize: 12.5, color: "var(--d-muted)", marginBottom: 14, lineHeight: 1.55 }}>
              Changing the Super Admin password requires a <strong>6-digit OTP</strong> sent to <strong>{fixedAdminEmail}</strong>.
            </p>

            {!otpStep ? (
              <div style={{ display: "grid", gap: 12 }}>
                <div className="swld-field">
                  <label className="swld-label" style={{ display: "flex", alignItems: "center", gap: 5 }}>
                    <Lock size={12} /> Super Admin Login Email (Locked)
                  </label>
                  <input
                    className="swld-input"
                    type="email"
                    value={fixedAdminEmail}
                    readOnly
                    disabled
                    style={{ opacity: 0.78, cursor: "not-allowed" }}
                  />
                  <span style={{ fontSize: 11, color: "var(--d-subtle)", marginTop: 2 }}>
                    Fixed login email — can only be changed directly from the Supabase database.
                  </span>
                </div>
                <div className="swld-field">
                  <label className="swld-label">New Password (min 8 characters)</label>
                  <input
                    className="swld-input"
                    type="password"
                    placeholder="Enter new password"
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      if (otpError) setOtpError("");
                    }}
                  />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Confirm New Password</label>
                  <input
                    className="swld-input"
                    type="password"
                    placeholder="Re-enter new password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (otpError) setOtpError("");
                    }}
                  />
                </div>

                {otpError && (
                  <div style={{ fontSize: 12.5, color: "var(--d-danger)", fontWeight: 600 }}>
                    {otpError}
                  </div>
                )}

                <button
                  type="button"
                  disabled={otpBusy}
                  className="swld-btn swld-btn-primary"
                  style={{ width: "100%", justifyContent: "center" }}
                  onClick={handleRequestOtp}
                >
                  <Mail size={14} /> {otpBusy ? "Sending OTP..." : "Send OTP to Admin Email"}
                </button>
              </div>
            ) : (
              <form onSubmit={handleVerifyOtp} style={{ display: "grid", gap: 12 }}>
                <div
                  style={{
                    padding: "10px 12px",
                    borderRadius: 10,
                    background: "var(--d-soft)",
                    border: "1px solid var(--d-border)",
                    fontSize: 12.5,
                    color: "var(--d-text)",
                    lineHeight: 1.5,
                  }}
                >
                  <CheckCircle2 size={14} style={{ display: "inline", marginRight: 6, color: "var(--d-success)" }} />
                  We sent a 6-digit code to <strong>{otpMaskedEmail}</strong>. Valid for 10 minutes.
                </div>

                <div className="swld-field">
                  <label className="swld-label">Enter 6-Digit OTP *</label>
                  <input
                    className="swld-input"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="123456"
                    value={otpCode}
                    onChange={(e) => {
                      setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                      if (otpError) setOtpError("");
                    }}
                    style={{
                      fontFamily: "ui-monospace, monospace",
                      fontSize: 18,
                      fontWeight: 700,
                      letterSpacing: "0.24em",
                      textAlign: "center",
                    }}
                    autoFocus
                    required
                  />
                </div>

                {otpError && (
                  <div style={{ fontSize: 12.5, color: "var(--d-danger)", fontWeight: 600 }}>
                    {otpError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={otpBusy}
                  className="swld-btn swld-btn-primary"
                  style={{ width: "100%", justifyContent: "center" }}
                >
                  <KeyRound size={14} /> {otpBusy ? "Verifying..." : "Verify OTP & Update Password"}
                </button>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <button
                    type="button"
                    disabled={otpBusy || otpCooldown > 0}
                    className="swld-btn swld-btn-ghost swld-btn-sm"
                    onClick={handleRequestOtp}
                  >
                    {otpCooldown > 0 ? `Resend in ${otpCooldown}s` : "Resend OTP"}
                  </button>
                  <button
                    type="button"
                    disabled={otpBusy}
                    className="swld-btn swld-btn-ghost swld-btn-sm"
                    onClick={() => {
                      setOtpStep(false);
                      setOtpCode("");
                      setOtpError("");
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
        <div className="swld-card">
          <div className="swld-card-title" style={{ marginBottom: 6 }}>Backup & Data Export</div>
          <p style={{ fontSize: 12.5, color: "var(--d-muted)", marginBottom: 14 }}>
            Download a full JSON backup of employees, interns, blogs, leads, chats, attendance, salaries, and documents.
          </p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button type="button" className="swld-btn swld-btn-primary swld-btn-sm" onClick={exportBackup}>
              <Download size={14} /> Export JSON Backup
            </button>
            <label className="swld-btn swld-btn-ghost swld-btn-sm" style={{ cursor: "pointer" }}>
              <Upload size={14} /> Import JSON
              <input type="file" accept="application/json" onChange={importBackup} style={{ display: "none" }} />
            </label>
            <button type="button" className="swld-btn swld-btn-danger swld-btn-sm" onClick={resetDemo}>
              <RotateCcw size={14} /> Reset Demo Data
            </button>
          </div>
        </div>

        <div className="swld-card" style={{ borderColor: "var(--d-border)", background: "var(--d-card)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--d-teal-text)", fontWeight: 800, marginBottom: 6 }}>
            <ShieldAlert size={17} /> Supabase Database Connected
          </div>
          <p style={{ fontSize: 12.5, lineHeight: 1.6, color: "var(--d-text)" }}>
            All admin data (employees, interns, hashed passwords, blogs, leads, group chats, attendance, salary, tasks, clients, documents, notices &amp; reminders) is saved server-side in <strong>Supabase Postgres (<code>public.swl_store</code>)</strong> with instant sync across every device.
          </p>
        </div>
      </div>
    </div>
  );
}

