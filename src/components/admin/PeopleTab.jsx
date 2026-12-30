"use client";

import React, { useMemo, useState } from "react";
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  KeyRound,
  Copy,
  RefreshCw,
  Award,
  FileSignature,
  IdCard,
  X,
  Eye,
  EyeOff,
  Shield,
  Upload,
  Link2,
  Check,
  Mail,
  MessageCircle,
  Ban,
  ShieldOff,
  ShieldAlert,
  UserX,
  CheckCircle2,
} from "lucide-react";
import {
  ADMIN_MODULES,
  COMPANY_DEPARTMENTS,
  EMPLOYEE_DESIGNATIONS,
  EXTRA_PERMISSIONS,
  INTERN_TRACKS,
  appendTrashItem,
  compressImageToDataUrl,
  flushAdminPatchNow,
  formatPersonCode,
  generatePassword,
  getInitials,
  inferDepartmentFromRole,
  replaceCodeYear,
  todayISO,
  uid,
  updateAdminDB,
} from "@/lib/admin-store";
import ConfirmDeleteModal from "./ConfirmDeleteModal";
import { PAYMENT_MODES, getMissingPayrollFields } from "./SalarySlipSheet";
import { isHrOrAdminUser } from "@/lib/chat-utils";

const generateOnboardingToken = () => {
  if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
    const bytes = new Uint8Array(8);
    window.crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
};

const getOnboardingUrl = (token) => {
  if (typeof window !== "undefined" && window.location.hostname.endsWith("localhost")) {
    return `${window.location.origin}/onboarding/${token}`;
  }
  return `https://smartweblens.in/onboarding/${token}`;
};

const getLinkStatusMeta = (link) => {
  if (link.used) return { key: "used", label: "Submitted", cls: "swld-badge-success" };
  const msLeft = link.expiresAt ? new Date(link.expiresAt).getTime() - Date.now() : 0;
  if (msLeft <= 0) return { key: "expired", label: "Expired", cls: "swld-badge-danger" };
  const daysLeft = Math.max(1, Math.ceil(msLeft / (1000 * 60 * 60 * 24)));
  return { key: "active", label: `Active · ${daysLeft}d left`, cls: "swld-badge-info" };
};

export default function PeopleTab({ mode, db, session, notify, onQuickDoc }) {
  const isIntern = mode === "interns";
  const linkKind = isIntern ? "intern" : "employee";
  const key = isIntern ? "interns" : "employees";
  const list = useMemo(() => db[key] || [], [db, key]);
  const roleLinks = useMemo(
    () => (db.onboardingLinks || []).filter((l) => l.kind === linkKind),
    [db.onboardingLinks, linkKind]
  );

  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkLabel, setLinkLabel] = useState("");
  const [linkEmail, setLinkEmail] = useState("");
  const [sendingEmailToken, setSendingEmailToken] = useState("");
  const [copiedToken, setCopiedToken] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [visiblePwd, setVisiblePwd] = useState({});
  const [statusModal, setStatusModal] = useState(null); // { item, nextStatus }
  const [statusReason, setStatusReason] = useState("");
  const [statusExitDate, setStatusExitDate] = useState(todayISO());
  const [statusRehire, setStatusRehire] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const defaultPermissions = isIntern
    ? ["overview", "work", "chat", "notices", "reminders", "attendance"]
    : ["overview", "leads", "chat", "notices", "reminders", "work", "attendance", "blogs"];

  const canGenerateDocs =
    session?.userType === "admin" ||
    (Array.isArray(session?.permissions) && session.permissions.includes("documents"));

  const canManagePayroll =
    session?.userType === "admin" ||
    (isHrOrAdminUser(session, db) &&
      Array.isArray(session?.permissions) &&
      session.permissions.includes("salary"));

  const getNextSeq = () => {
    const base = isIntern ? 260 : 1;
    const maxExisting = list.reduce((max, item) => {
      const code = String((isIntern ? item.internCode : item.empCode) || "");
      const m = code.match(/(\d+)$/);
      const n = m ? Number(m[1]) : 0;
      return n > max ? n : max;
    }, base - 1);
    return maxExisting + 1;
  };

  const makeEmpty = () => {
    const defaultDate = todayISO();
    const seq = getNextSeq();
    return {
      name: "",
      email: "",
      loginId: "",
      password: generatePassword(10),
      phone: "",
      photo: "",
      bloodGroup: "O+",
      dob: "",
      status: "Active",
      statusReason: "",
      exitDate: "",
      eligibleForRehire: true,
      defaultBasic: "",
      defaultHra: "",
      defaultSpecialAllowance: "",
      defaultConveyance: "",
      defaultEpf: "",
      defaultEsi: "",
      defaultProfessionalTax: "",
      defaultTds: "",
      defaultEmployerPf: "",
      defaultEmployerEsi: "",
      payMode: PAYMENT_MODES[0],
      workLocation: "Patna, Bihar",
      bankName: "",
      bankAccountNo: "",
      ifscCode: "",
      panNumber: "",
      uanNumber: "",
      pfNumber: "",
      esiNumber: "",
      permissions: defaultPermissions,
      ...(isIntern
        ? {
            internCode: formatPersonCode("intern", defaultDate, seq),
            college: "",
            track: "Full Stack Developer Intern (MERN)",
            customTrack: "",
            department: "Engineering",
            customDepartment: "",
            stipendType: "Paid",
            mentor: db.employees?.[0]?.name || "Super Admin",
            stipend: 5000,
            startDate: defaultDate,
            endDate: "",
            progress: 25,
          }
        : {
            empCode: formatPersonCode("employee", defaultDate, seq),
            designation: "Full Stack Developer (MERN)",
            customDesignation: "",
            department: "Engineering",
            customDepartment: "",
            salary: 25000,
            joinDate: defaultDate,
          }),
    };
  };

  const [form, setForm] = useState(makeEmpty);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return list.filter((p) => {
      const matchStatus = filterStatus === "All" || p.status === filterStatus;
      const matchQ =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.email || "").toLowerCase().includes(q) ||
        (p.loginId || "").toLowerCase().includes(q) ||
        (p.empCode || p.internCode || "").toLowerCase().includes(q);
      return matchStatus && matchQ;
    });
  }, [list, search, filterStatus]);

  const openNew = () => {
    setEditingId(null);
    setForm(makeEmpty());
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditingId(item.id);
    const derivedStipendType =
      item.stipendType ||
      (isIntern && !(Number(item.stipend || 0) > 0) ? "Unpaid" : "Paid");
    const knownTrack = !isIntern || INTERN_TRACKS.includes(item.track);
    const knownDesig = isIntern || EMPLOYEE_DESIGNATIONS.includes(item.designation);
    const rawDept = item.department || inferDepartmentFromRole(isIntern ? item.track : item.designation);
    const knownDept = COMPANY_DEPARTMENTS.includes(rawDept);
    setForm({
      ...item,
      password: "",
      dob: item.dob || "",
      stipendType: derivedStipendType,
      track: knownTrack ? item.track : "Other",
      customTrack: knownTrack ? "" : item.track || "",
      designation: knownDesig ? item.designation : "Other",
      customDesignation: knownDesig ? "" : item.designation || "",
      department: knownDept ? rawDept : "Other",
      customDepartment: knownDept ? "" : rawDept || "",
      payMode: item.payMode || PAYMENT_MODES[0],
      workLocation: item.workLocation || "Patna, Bihar",
      bankName: item.bankName || "",
      bankAccountNo: item.bankAccountNo || "",
      ifscCode: item.ifscCode || "",
      panNumber: item.panNumber || "",
      uanNumber: item.uanNumber || "",
      pfNumber: item.pfNumber || "",
      esiNumber: item.esiNumber || "",
      permissions: item.permissions || ["overview"],
    });
    setModalOpen(true);
  };

  const togglePerm = (modId) => {
    setForm((prev) => {
      const has = prev.permissions.includes(modId);
      return {
        ...prev,
        permissions: has
          ? prev.permissions.filter((m) => m !== modId)
          : [...prev.permissions, modId],
      };
    });
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.loginId.trim()) return;
    if (!editingId && !form.password.trim()) return;

    const finalTrack = isIntern
      ? form.track === "Other"
        ? String(form.customTrack || "").trim() || "Other"
        : form.track
      : form.track;
    const finalDesig = !isIntern
      ? form.designation === "Other"
        ? String(form.customDesignation || "").trim() || "Other"
        : form.designation
      : form.designation;
    const finalDept =
      form.department === "Other"
        ? String(form.customDepartment || "").trim() || "Other"
        : form.department || inferDepartmentFromRole(isIntern ? finalTrack : finalDesig);
    const finalStipendType = isIntern ? (form.stipendType === "Unpaid" ? "Unpaid" : "Paid") : undefined;
    const finalStipend = isIntern
      ? finalStipendType === "Unpaid"
        ? 0
        : Number(form.stipend) || 0
      : undefined;

    const cleanForm = {
      ...form,
      dob: form.dob || "",
      department: finalDept,
      ifscCode: String(form.ifscCode || "").toUpperCase().trim(),
      panNumber: String(form.panNumber || "").toUpperCase().trim(),
      ...(isIntern
        ? {
            track: finalTrack,
            stipendType: finalStipendType,
            stipend: finalStipend,
          }
        : {
            designation: finalDesig,
          }),
    };
    delete cleanForm.customTrack;
    delete cleanForm.customDesignation;
    delete cleanForm.customDepartment;

    if (editingId) {
      updateAdminDB(
        (prev) => ({
          ...prev,
          [key]: (prev[key] || []).map((p) =>
            p.id === editingId ? { ...p, ...cleanForm } : p
          ),
        }),
        {
          actor: session?.name,
          type: isIntern ? "Intern" : "Employee",
          message: `Updated ${isIntern ? "intern" : "employee"} "${cleanForm.name}" & access rights.`,
        }
      );
      notify(`${cleanForm.name} updated!`);
    } else {
      updateAdminDB(
        (prev) => ({
          ...prev,
          [key]: [{ id: uid(isIntern ? "int" : "emp"), ...cleanForm }, ...(prev[key] || [])],
        }),
        {
          actor: session?.name,
          type: isIntern ? "Intern" : "Employee",
          message: `Created ${isIntern ? "intern" : "employee"} login ID "${cleanForm.loginId}" for ${cleanForm.name}.`,
        }
      );
      notify(`${cleanForm.name} added with login ID: ${cleanForm.loginId}`);
    }
    flushAdminPatchNow();
    setModalOpen(false);
  };

  const handleDelete = (item) => {
    setDeleteTarget(item);
  };

  const confirmDelete = () => {
    const item = deleteTarget;
    if (!item) return;
    const code = isIntern ? item.internCode : item.empCode;
    updateAdminDB(
      (prev) => ({
        ...prev,
        [key]: (prev[key] || []).filter((p) => p.id !== item.id),
        trash: appendTrashItem(prev, {
          entity: key,
          label: item.name || (isIntern ? "Intern" : "Employee"),
          sublabel: [code, item.email, isIntern ? item.track : item.designation]
            .filter(Boolean)
            .join(" · "),
          record: item,
          deletedBy: session?.name || "Admin",
        }),
      }),
      {
        actor: session?.name,
        type: isIntern ? "Intern" : "Employee",
        message: `Moved ${isIntern ? "intern" : "employee"} "${item.name}" to Trash.`,
      }
    );
    setDeleteTarget(null);
    notify(`Moved "${item.name}" to Trash (restore anytime in 30 days)`);
  };

  const setPersonStatus = (
    item,
    nextStatus,
    reason = "",
    { exitDate = "", eligibleForRehire = true } = {}
  ) => {
    const needsReason =
      nextStatus === "Suspended" ||
      nextStatus === "Blocked" ||
      nextStatus === "Blacklisted" ||
      nextStatus === "Ex-Employee";
    const cleanReason = needsReason ? String(reason || "").trim() : "";
    const nowIso = new Date().toISOString();
    const resolvedExitDate =
      nextStatus === "Ex-Employee" || nextStatus === "Blacklisted"
        ? exitDate || item.exitDate || todayISO()
        : nextStatus === "Active"
        ? ""
        : item.exitDate || "";
    const resolvedRehire =
      nextStatus === "Blacklisted"
        ? false
        : nextStatus === "Ex-Employee"
        ? Boolean(eligibleForRehire)
        : true;

    updateAdminDB(
      (prev) => ({
        ...prev,
        [key]: (prev[key] || []).map((p) =>
          p.id === item.id
            ? {
                ...p,
                status: nextStatus,
                statusReason: cleanReason,
                exitDate: resolvedExitDate,
                eligibleForRehire: resolvedRehire,
                statusChangedAt: nowIso,
                statusChangedBy: session?.name || "Admin",
                pendingApproval: nextStatus === "Pending Verification",
              }
            : p
        ),
      }),
      {
        actor: session?.name,
        type: isIntern ? "Intern" : "Employee",
        message: `Changed ${isIntern ? "intern" : "employee"} "${item.name}" status to ${nextStatus}${cleanReason ? ` (Reason: ${cleanReason})` : ""}.`,
      }
    );
    notify(`${item.name} marked as ${nextStatus}`);
  };

  const openStatusReasonModal = (item, nextStatus) => {
    setStatusReason(item.statusReason || "");
    setStatusExitDate(item.exitDate || todayISO());
    setStatusRehire(nextStatus === "Blacklisted" ? false : item.eligibleForRehire !== false);
    setStatusModal({ item, nextStatus });
  };

  const confirmStatusModal = (e) => {
    e.preventDefault();
    if (!statusModal) return;
    const clean = statusReason.trim();
    if (!clean) {
      notify(`Please enter a reason to mark this account as ${statusModal.nextStatus}`);
      return;
    }
    setPersonStatus(statusModal.item, statusModal.nextStatus, clean, {
      exitDate: statusExitDate,
      eligibleForRehire: statusRehire,
    });
    setStatusModal(null);
    setStatusReason("");
  };

  const copyCreds = (item) => {
    const pwdText = item.password ? item.password : "(Set/Reset password in Edit)";
    const text = `SmartWebLens Login Credentials\nName: ${item.name}\nPortal: ${window.location.origin}/login\nLogin ID: ${item.loginId}\nPassword: ${pwdText}`;
    navigator.clipboard?.writeText(text);
    notify(`Copied login ID for ${item.name}!`);
  };

  const sendLinkEmail = async ({ token, email, label, expiresAt }) => {
    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      notify("Please enter a valid recipient email address");
      return;
    }
    setSendingEmailToken(token);
    try {
      const res = await fetch("/api/admin/send-onboarding-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          token,
          email: cleanEmail,
          recipientName: label || "",
          kind: linkKind,
          expiresAt,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        notify(data.error || "Failed to send email. Check SMTP settings.");
        return;
      }
      updateAdminDB((prev) => ({
        ...prev,
        onboardingLinks: (prev.onboardingLinks || []).map((l) =>
          l.token === token
            ? { ...l, sentToEmail: cleanEmail, sentAt: new Date().toISOString() }
            : l
        ),
      }));
      notify(`Onboarding link emailed to ${cleanEmail}!`);
    } catch {
      notify("Network error while sending email");
    } finally {
      setSendingEmailToken("");
    }
  };

  const handleCreateOnboardingLink = async (e) => {
    e.preventDefault();
    const token = generateOnboardingToken();
    const now = new Date();
    const expires = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const emailToSend = linkEmail.trim().toLowerCase();
    const labelClean = linkLabel.trim();
    const newLink = {
      token,
      kind: linkKind,
      label: labelClean,
      createdBy: session?.name || "Super Admin",
      createdAt: now.toISOString(),
      expiresAt: expires.toISOString(),
      used: false,
      usedAt: null,
      submittedRecordId: null,
      sentToEmail: "",
      sentAt: null,
    };

    updateAdminDB(
      (prev) => ({
        ...prev,
        onboardingLinks: [newLink, ...(prev.onboardingLinks || [])],
      }),
      {
        actor: session?.name,
        type: isIntern ? "Intern" : "Employee",
        message: `Generated 7-day ${isIntern ? "intern" : "employee"} onboarding link${newLink.label ? ` for ${newLink.label}` : ""}.`,
      }
    );
    setLinkLabel("");
    setLinkEmail("");
    const url = getOnboardingUrl(token);
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(url).catch(() => {});
      setCopiedToken(token);
      setTimeout(() => setCopiedToken(""), 2500);
    }

    if (emailToSend) {
      await sendLinkEmail({
        token,
        email: emailToSend,
        label: labelClean,
        expiresAt: newLink.expiresAt,
      });
    } else {
      notify(`${isIntern ? "Intern" : "Employee"} onboarding link generated & copied!`);
    }
  };

  const copyOnboardingLink = (token) => {
    const url = getOnboardingUrl(token);
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(url).catch(() => {});
    }
    setCopiedToken(token);
    setTimeout(() => setCopiedToken(""), 2200);
    notify("Link copied!");
  };

  const revokeOnboardingLink = (token) => {
    updateAdminDB((prev) => ({
      ...prev,
      onboardingLinks: (prev.onboardingLinks || []).filter((l) => l.token !== token),
    }));
    notify("Link revoked");
  };

  return (
    <div>
      <div className="swld-card">
        <div className="swld-card-head">
          <div>
            <div className="swld-card-title">
              {isIntern ? "Intern Management & Access" : "Employee Management & Access"}
            </div>
            <div className="swld-card-sub">
              Create login ID & password, control exact module permissions, and generate documents in 1 click.
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className="swld-btn swld-btn-ghost swld-btn-sm"
              onClick={() => setLinkModalOpen(true)}
            >
              <Link2 size={14} /> Generate {isIntern ? "Intern" : "Employee"} Form Link
            </button>
            <button type="button" className="swld-btn swld-btn-primary swld-btn-sm" onClick={openNew}>
              <Plus size={15} /> {isIntern ? "Add Intern" : "Add Employee"}
            </button>
          </div>
        </div>

        <div className="swld-toolbar">
          <div className="swld-search-wrap">
            <Search size={15} />
            <input
              className="swld-input"
              placeholder="Search name, ID, email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="swld-tabs">
            {(isIntern
              ? ["All", "Active", "Pending Verification", "Suspended", "Blocked", "Blacklisted", "Completed", "Dropped"]
              : ["All", "Active", "Pending Verification", "Ex-Employee", "Inactive", "Suspended", "Blocked", "Blacklisted"]
            ).map((st) => (
              <button
                key={st}
                type="button"
                className={`swld-tab ${filterStatus === st ? "active" : ""}`}
                onClick={() => setFilterStatus(st)}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="swld-table-wrap">
          <table className="swld-table">
            <thead>
              <tr>
                <th>{isIntern ? "Intern" : "Employee"}</th>
                <th>Login ID / Password</th>
                <th>{isIntern ? "Track / College" : "Role / Dept"}</th>
                <th>{isIntern ? "Stipend & Progress" : "Salary"}</th>
                <th>Access Modules</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => {
                const showPwd = !!visiblePwd[item.id];
                return (
                  <tr key={item.id}>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span className="swld-avatar sm">
                          {item.photo ? (
                            <img src={item.photo} alt={item.name} />
                          ) : (
                            getInitials(item.name)
                          )}
                        </span>
                        <div>
                          <div style={{ fontWeight: 700, color: "var(--d-heading)" }}>{item.name}</div>
                          <div style={{ fontSize: 11, color: "var(--d-subtle)" }}>
                            {isIntern ? item.internCode : item.empCode} · {item.email}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 12, color: "var(--d-teal-text)", fontWeight: 700 }}>
                        {item.loginId}
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11.5, color: "var(--d-muted)" }}>
                        <span style={{ fontFamily: "ui-monospace, monospace" }}>
                          {showPwd ? (item.password || "Hashed in DB") : "••••••••"}
                        </span>
                        <button
                          type="button"
                          onClick={() => setVisiblePwd((p) => ({ ...p, [item.id]: !p[item.id] }))}
                          style={{ background: "none", border: "none", color: "var(--d-subtle)", cursor: "pointer", padding: 2 }}
                          title={showPwd ? "Hide password" : "Show password"}
                        >
                          {showPwd ? <EyeOff size={12} /> : <Eye size={12} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => copyCreds(item)}
                          style={{ background: "none", border: "none", color: "var(--d-teal)", cursor: "pointer", padding: 2 }}
                          title="Copy credentials"
                        >
                          <Copy size={12} />
                        </button>
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{isIntern ? item.track : item.designation}</div>
                      <div style={{ fontSize: 11.5, color: "var(--d-subtle)" }}>
                        {isIntern ? item.college : item.department}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 700, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                        {isIntern && (item.stipendType === "Unpaid" || !(Number(item.stipend) > 0)) ? (
                          <span className="swld-badge swld-badge-neutral" style={{ fontSize: 10.5 }}>
                            Unpaid
                          </span>
                        ) : (
                          <>
                            <span>₹{Number(isIntern ? item.stipend : item.salary).toLocaleString("en-IN")}/mo</span>
                            {isIntern && (
                              <span className="swld-badge swld-badge-success" style={{ fontSize: 9.5, padding: "1px 6px" }}>
                                Paid
                              </span>
                            )}
                          </>
                        )}
                      </div>
                      {isIntern && (
                        <div style={{ width: 96, marginTop: 4 }}>
                          <div className="swld-progress">
                            <span style={{ width: `${item.progress || 0}%` }} />
                          </div>
                          <div style={{ fontSize: 10.5, color: "var(--d-subtle)", marginTop: 2 }}>
                            {item.progress || 0}% complete
                          </div>
                        </div>
                      )}
                      {canManagePayroll && (() => {
                        const pCheck = getMissingPayrollFields(
                          { ...item, kind: isIntern ? "Intern" : "Employee", base: isIntern ? item.stipend : item.salary },
                          {}
                        );
                        if (!pCheck.requiredApplicable) return null;
                        return pCheck.isReady ? (
                          <div style={{ marginTop: 4 }}>
                            <span className="swld-badge swld-badge-success" style={{ fontSize: 9.5, padding: "1px 6px" }}>
                              Payroll Ready
                            </span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            className="swld-badge swld-badge-warn"
                            style={{ marginTop: 4, fontSize: 9.5, padding: "2px 7px", border: "none", cursor: "pointer" }}
                            title={`Missing: ${pCheck.missing.map((m) => m.label).join(", ")}`}
                          >
                            Setup Payroll ({pCheck.missing.length} missing)
                          </button>
                        );
                      })()}
                    </td>
                    <td>
                      <span className="swld-badge swld-badge-info">
                        <Shield size={11} /> {(item.permissions || []).length} modules
                      </span>
                    </td>
                    <td>
                      <span
                        className={`swld-badge ${
                          item.status === "Active"
                            ? "swld-badge-success"
                            : item.status === "Pending Verification" || item.status === "Suspended"
                            ? "swld-badge-warn"
                            : item.status === "Completed"
                            ? "swld-badge-teal"
                            : item.status === "Ex-Employee" || item.status === "Inactive"
                            ? "swld-badge-neutral"
                            : "swld-badge-danger"
                        }`}
                        style={
                          item.status === "Blacklisted"
                            ? { background: "#7f1d1d", color: "#ffffff" }
                            : undefined
                        }
                        title={item.statusReason || ""}
                      >
                        {item.status}
                      </span>
                      {item.exitDate && (item.status === "Ex-Employee" || item.status === "Blacklisted") && (
                        <div style={{ fontSize: 10.5, color: "var(--d-subtle)", marginTop: 3 }}>
                          Left: {item.exitDate}
                          {item.status === "Ex-Employee" && (
                            <span> · {item.eligibleForRehire === false ? "No Rehire" : "Rehire OK"}</span>
                          )}
                        </div>
                      )}
                      {(item.status === "Suspended" || item.status === "Blocked" || item.status === "Blacklisted" || item.status === "Ex-Employee") && item.statusReason && (
                        <div
                          style={{
                            fontSize: 10.5,
                            color:
                              item.status === "Blocked" || item.status === "Blacklisted"
                                ? "#dc2626"
                                : item.status === "Suspended"
                                ? "#b45309"
                                : "var(--d-muted)",
                            marginTop: 2,
                            maxWidth: 160,
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                          title={item.statusReason}
                        >
                          {item.statusReason}
                        </div>
                      )}
                    </td>
                    <td>
                      <div className="swld-row-actions">
                        {item.status === "Active" ? (
                          <>
                            {!isIntern && (
                              <button
                                type="button"
                                className="swld-btn swld-btn-ghost swld-btn-sm"
                                onClick={() => openStatusReasonModal(item, "Ex-Employee")}
                                title="Mark as Ex-Employee (with exit details)"
                              >
                                <UserX size={13} />
                              </button>
                            )}
                            <button
                              type="button"
                              className="swld-btn swld-btn-ghost swld-btn-sm"
                              style={{ color: "#d97706" }}
                              onClick={() => openStatusReasonModal(item, "Suspended")}
                              title="Suspend account with reason"
                            >
                              <Ban size={13} />
                            </button>
                            <button
                              type="button"
                              className="swld-btn swld-btn-danger swld-btn-sm"
                              onClick={() => openStatusReasonModal(item, "Blocked")}
                              title="Block account with reason"
                            >
                              <ShieldOff size={13} />
                            </button>
                            <button
                              type="button"
                              className="swld-btn swld-btn-sm"
                              style={{ background: "#7f1d1d", color: "#fff" }}
                              onClick={() => openStatusReasonModal(item, "Blacklisted")}
                              title="Blacklist account"
                            >
                              <ShieldAlert size={13} />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="swld-btn swld-btn-ghost swld-btn-sm"
                              style={{ color: "#059669" }}
                              onClick={() => setPersonStatus(item, "Active")}
                              title="Activate account"
                            >
                              <CheckCircle2 size={13} />
                            </button>
                            {item.status !== "Blacklisted" && (
                              <button
                                type="button"
                                className="swld-btn swld-btn-sm"
                                style={{ background: "#7f1d1d", color: "#fff" }}
                                onClick={() => openStatusReasonModal(item, "Blacklisted")}
                                title="Blacklist account"
                              >
                                <ShieldAlert size={13} />
                              </button>
                            )}
                          </>
                        )}
                        {canGenerateDocs && (
                          <>
                            <button
                              type="button"
                              className="swld-btn swld-btn-ghost swld-btn-sm"
                              onClick={() => onQuickDoc("certificate", item, isIntern ? "Intern" : "Employee")}
                              title="Generate Certificate"
                            >
                              <Award size={13} />
                            </button>
                            <button
                              type="button"
                              className="swld-btn swld-btn-ghost swld-btn-sm"
                              onClick={() => onQuickDoc("offer", item, isIntern ? "Intern" : "Employee")}
                              title="Generate Offer Letter"
                            >
                              <FileSignature size={13} />
                            </button>
                            <button
                              type="button"
                              className="swld-btn swld-btn-ghost swld-btn-sm"
                              onClick={() => onQuickDoc("idcard", item, isIntern ? "Intern" : "Employee")}
                              title="Generate ID Card"
                            >
                              <IdCard size={13} />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          className="swld-btn swld-btn-ghost swld-btn-sm"
                          onClick={() => openEdit(item)}
                          title="Edit & Permissions"
                        >
                          <Edit3 size={13} />
                        </button>
                        <button
                          type="button"
                          className="swld-btn swld-btn-danger swld-btn-sm"
                          onClick={() => handleDelete(item)}
                          title="Delete"
                        >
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
      </div>

      {/* Add/Edit Modal with Login ID, Password & RBAC Permission Matrix */}
      {modalOpen && (
        <div className="swld-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="swld-modal" onClick={(e) => e.stopPropagation()}>
            <div className="swld-modal-head">
              <div className="swld-modal-title">
                {editingId ? "Edit" : "Add"} {isIntern ? "Intern" : "Employee"} & Access Permissions
              </div>
              <button type="button" className="swld-icon-btn" onClick={() => setModalOpen(false)}>
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSave}>
              <div className="swld-form-grid">
                <div className="swld-field">
                  <label className="swld-label">Full Name *</label>
                  <input
                    className="swld-input"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>
                <div className="swld-field">
                  <label className="swld-label">{isIntern ? "Intern Code" : "Employee Code"}</label>
                  <input
                    className="swld-input"
                    value={isIntern ? form.internCode : form.empCode}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        [isIntern ? "internCode" : "empCode"]: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Email *</label>
                  <input
                    className="swld-input"
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Phone</label>
                  <input
                    className="swld-input"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                </div>

                {/* Login credentials */}
                <div className="swld-field">
                  <label className="swld-label">
                    <KeyRound size={11} style={{ display: "inline", marginRight: 4 }} />
                    Login ID (for /login) *
                  </label>
                  <input
                    className="swld-input"
                    required
                    placeholder={isIntern ? "name.int" : "name.swl"}
                    value={form.loginId}
                    onChange={(e) => setForm({ ...form, loginId: e.target.value })}
                  />
                </div>
                <div className="swld-field">
                  <label className="swld-label">
                    {editingId ? "New Password (optional)" : "Password *"}
                  </label>
                  <div style={{ display: "flex", gap: 6 }}>
                    <input
                      className="swld-input"
                      required={!editingId}
                      placeholder={editingId ? "Leave blank to keep current" : "Enter or generate"}
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                    />
                    <button
                      type="button"
                      className="swld-btn swld-btn-ghost swld-btn-sm"
                      onClick={() => setForm({ ...form, password: generatePassword(10) })}
                      title="Generate random password"
                    >
                      <RefreshCw size={14} />
                    </button>
                  </div>
                </div>

                {isIntern ? (
                  <>
                    <div className="swld-field">
                      <label className="swld-label">College / University</label>
                      <input
                        className="swld-input"
                        value={form.college}
                        onChange={(e) => setForm({ ...form, college: e.target.value })}
                      />
                    </div>
                    <div className="swld-field">
                      <label className="swld-label">Track / Domain</label>
                      <select
                        className="swld-select"
                        value={form.track}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            track: e.target.value,
                            department: inferDepartmentFromRole(e.target.value),
                          })
                        }
                      >
                        {INTERN_TRACKS.map((tr) => (
                          <option key={tr} value={tr}>
                            {tr}
                          </option>
                        ))}
                      </select>
                    </div>
                    {form.track === "Other" && (
                      <div className="swld-field">
                        <label className="swld-label">Custom Track / Domain *</label>
                        <input
                          className="swld-input"
                          required
                          placeholder="e.g. Cybersecurity Intern"
                          value={form.customTrack || ""}
                          onChange={(e) => setForm({ ...form, customTrack: e.target.value })}
                        />
                      </div>
                    )}
                    <div className="swld-field">
                      <label className="swld-label">Department (for ID Card)</label>
                      <select
                        className="swld-select"
                        value={form.department || "Engineering"}
                        onChange={(e) => setForm({ ...form, department: e.target.value })}
                      >
                        {COMPANY_DEPARTMENTS.map((dept) => (
                          <option key={dept} value={dept}>
                            {dept}
                          </option>
                        ))}
                      </select>
                    </div>
                    {form.department === "Other" && (
                      <div className="swld-field">
                        <label className="swld-label">Custom Department *</label>
                        <input
                          className="swld-input"
                          required
                          placeholder="e.g. Research & Innovation"
                          value={form.customDepartment || ""}
                          onChange={(e) => setForm({ ...form, customDepartment: e.target.value })}
                        />
                      </div>
                    )}
                    <div className="swld-field">
                      <label className="swld-label">Internship Type (Paid / Unpaid)</label>
                      <select
                        className="swld-select"
                        value={form.stipendType || "Paid"}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            stipendType: e.target.value,
                            stipend: e.target.value === "Unpaid" ? 0 : form.stipend || 5000,
                          })
                        }
                      >
                        <option value="Paid">Paid Internship</option>
                        <option value="Unpaid">Unpaid Internship</option>
                      </select>
                    </div>
                    {form.stipendType !== "Unpaid" && (
                      <div className="swld-field">
                        <label className="swld-label">Monthly Stipend (₹)</label>
                        <input
                          className="swld-input"
                          type="number"
                          min={0}
                          value={form.stipend}
                          onChange={(e) => setForm({ ...form, stipend: Number(e.target.value) })}
                        />
                      </div>
                    )}
                    <div className="swld-field">
                      <label className="swld-label">Progress (%)</label>
                      <input
                        className="swld-input"
                        type="number"
                        min={0}
                        max={100}
                        value={form.progress}
                        onChange={(e) => setForm({ ...form, progress: Number(e.target.value) })}
                      />
                    </div>
                    <div className="swld-field">
                      <label className="swld-label">Start Date (updates code year)</label>
                      <input
                        className="swld-input"
                        type="date"
                        value={form.startDate}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            startDate: e.target.value,
                            internCode: replaceCodeYear(form.internCode, e.target.value),
                          })
                        }
                      />
                    </div>
                    <div className="swld-field">
                      <label className="swld-label">End Date</label>
                      <input
                        className="swld-input"
                        type="date"
                        value={form.endDate}
                        onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="swld-field">
                      <label className="swld-label">Designation / Role</label>
                      <select
                        className="swld-select"
                        value={form.designation}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            designation: e.target.value,
                            department: inferDepartmentFromRole(e.target.value),
                          })
                        }
                      >
                        {EMPLOYEE_DESIGNATIONS.map((role) => (
                          <option key={role} value={role}>
                            {role}
                          </option>
                        ))}
                      </select>
                    </div>
                    {form.designation === "Other" && (
                      <div className="swld-field">
                        <label className="swld-label">Custom Designation *</label>
                        <input
                          className="swld-input"
                          required
                          placeholder="e.g. Cloud Architect"
                          value={form.customDesignation || ""}
                          onChange={(e) => setForm({ ...form, customDesignation: e.target.value })}
                        />
                      </div>
                    )}
                    <div className="swld-field">
                      <label className="swld-label">Department</label>
                      <select
                        className="swld-select"
                        value={form.department}
                        onChange={(e) => setForm({ ...form, department: e.target.value })}
                      >
                        {COMPANY_DEPARTMENTS.map((dept) => (
                          <option key={dept} value={dept}>
                            {dept}
                          </option>
                        ))}
                      </select>
                    </div>
                    {form.department === "Other" && (
                      <div className="swld-field">
                        <label className="swld-label">Custom Department *</label>
                        <input
                          className="swld-input"
                          required
                          placeholder="e.g. Product Strategy"
                          value={form.customDepartment || ""}
                          onChange={(e) => setForm({ ...form, customDepartment: e.target.value })}
                        />
                      </div>
                    )}
                    <div className="swld-field">
                      <label className="swld-label">Base Salary (₹/mo)</label>
                      <input
                        className="swld-input"
                        type="number"
                        value={form.salary}
                        onChange={(e) => setForm({ ...form, salary: Number(e.target.value) })}
                      />
                    </div>
                    <div className="swld-field">
                      <label className="swld-label">Joining Date (updates code year)</label>
                      <input
                        className="swld-input"
                        type="date"
                        value={form.joinDate}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            joinDate: e.target.value,
                            empCode: replaceCodeYear(form.empCode, e.target.value),
                          })
                        }
                      />
                    </div>
                  </>
                )}

                <div className="swld-field">
                  <label className="swld-label">Status</label>
                  <select
                    className="swld-select"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                  >
                    {isIntern ? (
                      <>
                        <option>Active</option>
                        <option>Pending Verification</option>
                        <option>Suspended</option>
                        <option>Blocked</option>
                        <option>Blacklisted</option>
                        <option>Completed</option>
                        <option>Dropped</option>
                      </>
                    ) : (
                      <>
                        <option>Active</option>
                        <option>Pending Verification</option>
                        <option>Ex-Employee</option>
                        <option>Inactive</option>
                        <option>Suspended</option>
                        <option>Blocked</option>
                        <option>Blacklisted</option>
                      </>
                    )}
                  </select>
                </div>
                <div className="swld-field">
                  <label className="swld-label">Blood Group (for ID Card)</label>
                  <input
                    className="swld-input"
                    value={form.bloodGroup}
                    onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                  />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Date of Birth (for ID Card)</label>
                  <input
                    className="swld-input"
                    type="date"
                    value={form.dob || ""}
                    onChange={(e) => setForm({ ...form, dob: e.target.value })}
                  />
                </div>
                {(form.status === "Suspended" || form.status === "Blocked" || form.status === "Blacklisted" || form.status === "Ex-Employee") && (
                  <>
                    <div className="swld-field swld-col-span-2">
                      <label className="swld-label">
                        {form.status === "Ex-Employee" ? "Exit / Leaving Reason" : `Reason for ${form.status} Status (shown to user)`}
                      </label>
                      <input
                        className="swld-input"
                        placeholder={`Enter reason for ${form.status}...`}
                        value={form.statusReason || ""}
                        onChange={(e) => setForm({ ...form, statusReason: e.target.value })}
                      />
                    </div>
                    {(form.status === "Ex-Employee" || form.status === "Blacklisted") && (
                      <>
                        <div className="swld-field">
                          <label className="swld-label">Exit / Relieving Date</label>
                          <input
                            className="swld-input"
                            type="date"
                            value={form.exitDate || ""}
                            onChange={(e) => setForm({ ...form, exitDate: e.target.value })}
                          />
                        </div>
                        <div className="swld-field" style={{ justifyContent: "center" }}>
                          <label style={{ display: "inline-flex", alignItems: "center", gap: 8, cursor: "pointer", fontSize: 13, fontWeight: 600 }}>
                            <input
                              type="checkbox"
                              checked={form.status === "Blacklisted" ? false : form.eligibleForRehire !== false}
                              disabled={form.status === "Blacklisted"}
                              onChange={(e) => setForm({ ...form, eligibleForRehire: e.target.checked })}
                            />
                            Eligible for rehire
                          </label>
                        </div>
                      </>
                    )}
                  </>
                )}
                <div className="swld-field swld-col-span-2">
                  <label className="swld-label">Profile Photo (auto-fills ID Card)</label>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <span className="swld-avatar lg">
                      {form.photo ? <img src={form.photo} alt={form.name || "Photo"} /> : getInitials(form.name || "SW")}
                    </span>
                    <label className="swld-btn swld-btn-ghost swld-btn-sm" style={{ cursor: "pointer" }}>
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
                        Remove
                      </button>
                    )}
                  </div>
                </div>

                {/* Post-Onboarding Payroll, Bank & Statutory Details (Admin & HR only) */}
                {canManagePayroll && (() => {
                  const pCheck = getMissingPayrollFields(
                    {
                      ...form,
                      kind: isIntern ? "Intern" : "Employee",
                      base: isIntern ? form.stipend : form.salary,
                    },
                    {}
                  );
                  return (
                    <div
                      className="swld-field swld-col-span-2"
                      style={{
                        marginTop: 8,
                        padding: 14,
                        borderRadius: 12,
                        border: "1px solid var(--d-border)",
                        background: "var(--d-soft)",
                        display: "flex",
                        flexDirection: "column",
                        gap: 12,
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 800, color: "var(--d-heading)" }}>
                            Payroll, Bank &amp; Statutory Details (Post-Onboarding)
                          </div>
                          <div style={{ fontSize: 11, color: "var(--d-muted)" }}>
                            Auto-fills monthly Salary Slips and is required before marking salary as Paid.
                          </div>
                        </div>
                        {pCheck.requiredApplicable ? (
                          <span className={`swld-badge ${pCheck.isReady ? "swld-badge-success" : "swld-badge-warn"}`}>
                            {pCheck.isReady ? "Payroll Ready" : `${pCheck.missing.length} Required Missing`}
                          </span>
                        ) : (
                          <span className="swld-badge swld-badge-neutral">Unpaid — Optional</span>
                        )}
                      </div>

                      <div>
                        <div style={{ fontSize: 11.5, fontWeight: 800, color: "var(--d-heading)", marginBottom: 6 }}>
                          Earnings Components (₹ / month)
                        </div>
                        <div className="swld-form-grid">
                          <div className="swld-field">
                            <label className="swld-label">{isIntern ? "Default Stipend" : "Basic Salary (default 50%)"}</label>
                            <input type="number" min="0" className="swld-input" placeholder="Auto" value={form.defaultBasic ?? ""} onChange={(e) => setForm({ ...form, defaultBasic: e.target.value })} />
                          </div>
                          <div className="swld-field">
                            <label className="swld-label">HRA (default 25%)</label>
                            <input type="number" min="0" className="swld-input" placeholder="Auto" value={form.defaultHra ?? ""} onChange={(e) => setForm({ ...form, defaultHra: e.target.value })} />
                          </div>
                          <div className="swld-field">
                            <label className="swld-label">Special Allowance</label>
                            <input type="number" min="0" className="swld-input" placeholder="Auto" value={form.defaultSpecialAllowance ?? ""} onChange={(e) => setForm({ ...form, defaultSpecialAllowance: e.target.value })} />
                          </div>
                          <div className="swld-field">
                            <label className="swld-label">Conveyance / Internet</label>
                            <input type="number" min="0" className="swld-input" placeholder="0" value={form.defaultConveyance ?? ""} onChange={(e) => setForm({ ...form, defaultConveyance: e.target.value })} />
                          </div>
                        </div>
                      </div>

                      <div style={{ paddingTop: 8, borderTop: "1px solid var(--d-border)" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                          <span style={{ fontSize: 11.5, fontWeight: 800, color: "var(--d-heading)" }}>
                            Default Deductions (₹ / month)
                          </span>
                          <button
                            type="button"
                            className="swld-btn swld-btn-ghost swld-btn-sm"
                            style={{ padding: "3px 8px", fontSize: 10.5 }}
                            onClick={() => {
                              const gross = Number(isIntern ? form.stipend : form.salary) || 0;
                              const basic = Number(form.defaultBasic) || Math.round(gross * (isIntern ? 1 : 0.5));
                              const pf = Math.round(Math.min(basic, 15000) * 0.12);
                              setForm({ ...form, defaultEpf: pf, defaultEmployerPf: pf });
                            }}
                          >
                            Auto 12% PF
                          </button>
                        </div>
                        <div className="swld-form-grid">
                          <div className="swld-field">
                            <label className="swld-label">Employee PF</label>
                            <input type="number" min="0" className="swld-input" placeholder="0" value={form.defaultEpf ?? ""} onChange={(e) => setForm({ ...form, defaultEpf: e.target.value })} />
                          </div>
                          <div className="swld-field">
                            <label className="swld-label">Employee ESI</label>
                            <input type="number" min="0" className="swld-input" placeholder="0" value={form.defaultEsi ?? ""} onChange={(e) => setForm({ ...form, defaultEsi: e.target.value })} />
                          </div>
                          <div className="swld-field">
                            <label className="swld-label">Professional Tax (PT)</label>
                            <input type="number" min="0" className="swld-input" placeholder="0" value={form.defaultProfessionalTax ?? ""} onChange={(e) => setForm({ ...form, defaultProfessionalTax: e.target.value })} />
                          </div>
                          <div className="swld-field">
                            <label className="swld-label">TDS (Income Tax)</label>
                            <input type="number" min="0" className="swld-input" placeholder="0" value={form.defaultTds ?? ""} onChange={(e) => setForm({ ...form, defaultTds: e.target.value })} />
                          </div>
                        </div>
                      </div>

                      <div style={{ paddingTop: 8, borderTop: "1px solid var(--d-border)" }}>
                        <div style={{ fontSize: 11.5, fontWeight: 800, color: "var(--d-heading)", marginBottom: 6 }}>
                          Employer Contribution (CTC Note)
                        </div>
                        <div className="swld-form-grid">
                          <div className="swld-field">
                            <label className="swld-label">Employer PF</label>
                            <input type="number" min="0" className="swld-input" placeholder="0" value={form.defaultEmployerPf ?? ""} onChange={(e) => setForm({ ...form, defaultEmployerPf: e.target.value })} />
                          </div>
                          <div className="swld-field">
                            <label className="swld-label">Employer ESI</label>
                            <input type="number" min="0" className="swld-input" placeholder="0" value={form.defaultEmployerEsi ?? ""} onChange={(e) => setForm({ ...form, defaultEmployerEsi: e.target.value })} />
                          </div>
                        </div>
                      </div>

                      <div style={{ paddingTop: 8, borderTop: "1px solid var(--d-border)" }}>
                        <div style={{ fontSize: 11.5, fontWeight: 800, color: "var(--d-heading)", marginBottom: 6 }}>
                          Payment &amp; Work Info
                        </div>
                        <div className="swld-form-grid">
                          <div className="swld-field">
                            <label className="swld-label">Default Payment Mode *</label>
                            <select className="swld-select" value={form.payMode || PAYMENT_MODES[0]} onChange={(e) => setForm({ ...form, payMode: e.target.value })}>
                              {PAYMENT_MODES.map((m) => (
                                <option key={m} value={m}>{m}</option>
                              ))}
                            </select>
                          </div>
                          <div className="swld-field">
                            <label className="swld-label">Work Location *</label>
                            <input className="swld-input" placeholder="e.g. Patna, Bihar" value={form.workLocation || ""} onChange={(e) => setForm({ ...form, workLocation: e.target.value })} />
                          </div>
                        </div>
                      </div>

                      <div style={{ paddingTop: 8, borderTop: "1px solid var(--d-border)" }}>
                        <div style={{ fontSize: 11.5, fontWeight: 800, color: "var(--d-heading)", marginBottom: 6 }}>
                          Bank &amp; Statutory IDs
                        </div>
                        <div className="swld-form-grid">
                          <div className="swld-field">
                            <label className="swld-label">Bank Name *</label>
                            <input className="swld-input" placeholder="e.g. HDFC Bank" value={form.bankName || ""} onChange={(e) => setForm({ ...form, bankName: e.target.value })} />
                          </div>
                          <div className="swld-field">
                            <label className="swld-label">Account Number *</label>
                            <input className="swld-input" placeholder="Account number" value={form.bankAccountNo || ""} onChange={(e) => setForm({ ...form, bankAccountNo: e.target.value })} style={{ fontFamily: "ui-monospace, monospace" }} />
                          </div>
                          <div className="swld-field">
                            <label className="swld-label">IFSC Code *</label>
                            <input className="swld-input" placeholder="e.g. HDFC0001234" value={form.ifscCode || ""} onChange={(e) => setForm({ ...form, ifscCode: e.target.value.toUpperCase() })} style={{ fontFamily: "ui-monospace, monospace" }} />
                          </div>
                          <div className="swld-field">
                            <label className="swld-label">PAN Number {!isIntern ? "*" : "(optional)"}</label>
                            <input className="swld-input" placeholder="ABCDE1234F" value={form.panNumber || ""} onChange={(e) => setForm({ ...form, panNumber: e.target.value.toUpperCase() })} style={{ fontFamily: "ui-monospace, monospace" }} />
                          </div>
                          <div className="swld-field">
                            <label className="swld-label">UAN (EPF)</label>
                            <input className="swld-input" placeholder="12-digit UAN" value={form.uanNumber || ""} onChange={(e) => setForm({ ...form, uanNumber: e.target.value })} style={{ fontFamily: "ui-monospace, monospace" }} />
                          </div>
                          <div className="swld-field">
                            <label className="swld-label">PF Member ID</label>
                            <input className="swld-input" placeholder="Optional" value={form.pfNumber || ""} onChange={(e) => setForm({ ...form, pfNumber: e.target.value })} style={{ fontFamily: "ui-monospace, monospace" }} />
                          </div>
                          <div className="swld-field swld-col-span-2">
                            <label className="swld-label">ESI / IP Number</label>
                            <input className="swld-input" placeholder="Optional" value={form.esiNumber || ""} onChange={(e) => setForm({ ...form, esiNumber: e.target.value })} style={{ fontFamily: "ui-monospace, monospace" }} />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Role-Based Module Access Checkboxes */}
                <div className="swld-field swld-col-span-2" style={{ marginTop: 6 }}>
                  <label className="swld-label">
                    Module Access Permissions (select which modules this ID can access after login)
                  </label>
                  <div className="swld-perm-grid">
                    {ADMIN_MODULES.map((m) => (
                      <label key={m.id} className="swld-perm-chip">
                        <input
                          type="checkbox"
                          checked={(form.permissions || []).includes(m.id)}
                          onChange={() => togglePerm(m.id)}
                        />
                        <span>{m.label}</span>
                      </label>
                    ))}
                  </div>
                  <div style={{ marginTop: 10 }}>
                    <div style={{ fontSize: 11.5, fontWeight: 700, color: "var(--d-subtle)", marginBottom: 6 }}>
                      Special Actions (Super Admin &amp; HR have these automatically)
                    </div>
                    <div className="swld-perm-grid">
                      {EXTRA_PERMISSIONS.map((p) => (
                        <label key={p.id} className="swld-perm-chip" title={p.hint}>
                          <input
                            type="checkbox"
                            checked={(form.permissions || []).includes(p.id)}
                            onChange={() => togglePerm(p.id)}
                          />
                          <span>{p.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="swld-modal-foot">
                <button type="button" className="swld-btn swld-btn-ghost" onClick={() => setModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="swld-btn swld-btn-primary">
                  {editingId ? "Save Changes" : "Create Account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ═══════════ MODAL: GENERATE ONE-TIME ONBOARDING LINKS ═══════════ */}
      {linkModalOpen && (
        <div className="swld-modal-backdrop" onClick={() => setLinkModalOpen(false)}>
          <div className="swld-modal" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
            <div className="swld-modal-head">
              <div>
                <div className="swld-modal-title">
                  Generate {isIntern ? "Intern" : "Employee"} Onboarding Link
                </div>
                <div style={{ fontSize: 12.5, color: "var(--d-muted)", marginTop: 2 }}>
                  Each link is <strong>one-time use</strong> and expires after <strong>7 days</strong>. Submitted accounts are automatically set to <strong>Active</strong> (you can set their password, adjust permissions, or suspend/block them anytime).
                </div>
              </div>
              <button type="button" className="swld-icon-btn" onClick={() => setLinkModalOpen(false)}>
                <X size={16} />
              </button>
            </div>

            <form
              onSubmit={handleCreateOnboardingLink}
              style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10, marginBottom: 18 }}
            >
              <input
                className="swld-input"
                placeholder={`Optional ${isIntern ? "intern" : "employee"} name`}
                value={linkLabel}
                onChange={(e) => setLinkLabel(e.target.value)}
              />
              <input
                className="swld-input"
                type="email"
                placeholder="Email to auto-send (optional)"
                value={linkEmail}
                onChange={(e) => setLinkEmail(e.target.value)}
              />
              <button
                type="submit"
                disabled={Boolean(sendingEmailToken)}
                className="swld-btn swld-btn-primary"
                style={{ justifyContent: "center" }}
              >
                {linkEmail.trim() ? (
                  <>
                    <Mail size={14} /> {sendingEmailToken ? "Sending..." : "Generate & Send Email"}
                  </>
                ) : (
                  <>
                    <Link2 size={14} /> Generate &amp; Copy Link
                  </>
                )}
              </button>
            </form>

            {roleLinks.length === 0 ? (
              <div style={{ padding: 24, textAlign: "center", color: "var(--d-subtle)", fontSize: 13, background: "var(--d-soft)", borderRadius: 12 }}>
                No {isIntern ? "intern" : "employee"} onboarding links generated yet.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10, maxHeight: 360, overflowY: "auto" }}>
                {roleLinks.map((lnk) => {
                  const meta = getLinkStatusMeta(lnk);
                  const url = getOnboardingUrl(lnk.token);
                  const waText = encodeURIComponent(
                    `Welcome to SmartWebLens! Please fill out this secure form to submit your ${isIntern ? "internship" : "employee"} onboarding details (One-time link, valid for 7 days):\n${url}`
                  );
                  return (
                    <div
                      key={lnk.token}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 10,
                        flexWrap: "wrap",
                        padding: "12px 14px",
                        borderRadius: 12,
                        border: "1px solid var(--d-border)",
                        background: "var(--d-soft)",
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 4 }}>
                          <span className={`swld-badge ${meta.cls}`}>{meta.label}</span>
                          {(lnk.submittedCompany || lnk.label) && (
                            <strong style={{ fontSize: 13, color: "var(--d-heading)" }}>
                              {lnk.submittedCompany || lnk.label}
                            </strong>
                          )}
                          {lnk.sentToEmail && (
                            <span className="swld-badge swld-badge-teal">
                              <Mail size={10} /> Sent to {lnk.sentToEmail}
                            </span>
                          )}
                        </div>
                        <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 11.5, color: "var(--d-muted)", wordBreak: "break-all" }}>
                          {url}
                        </div>
                      </div>
                      <div className="swld-row-actions">
                        {meta.key === "active" && (
                          <>
                            <button
                              type="button"
                              className="swld-btn swld-btn-ghost swld-btn-sm"
                              onClick={() => copyOnboardingLink(lnk.token)}
                            >
                              {copiedToken === lnk.token ? <Check size={13} /> : <Copy size={13} />}
                              {copiedToken === lnk.token ? "Copied" : "Copy"}
                            </button>
                            <button
                              type="button"
                              className="swld-btn swld-btn-ghost swld-btn-sm"
                              disabled={sendingEmailToken === lnk.token}
                              onClick={() => {
                                const targetEmail = window.prompt(
                                  "Enter recipient email address:",
                                  lnk.sentToEmail || ""
                                );
                                if (targetEmail) {
                                  sendLinkEmail({
                                    token: lnk.token,
                                    email: targetEmail,
                                    label: lnk.label,
                                    expiresAt: lnk.expiresAt,
                                  });
                                }
                              }}
                              title="Send link by email"
                            >
                              <Mail size={13} />
                              {sendingEmailToken === lnk.token ? "Sending..." : "Email"}
                            </button>
                            <a
                              href={`https://wa.me/?text=${waText}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="swld-btn swld-btn-primary swld-btn-sm"
                              style={{ textDecoration: "none" }}
                            >
                              <MessageCircle size={13} /> WhatsApp
                            </a>
                          </>
                        )}
                        <button
                          type="button"
                          className="swld-btn swld-btn-danger swld-btn-sm"
                          onClick={() => revokeOnboardingLink(lnk.token)}
                          title="Delete / Revoke link"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ═══════════ MODAL: STATUS REASON (EX-EMPLOYEE / SUSPEND / BLOCK / BLACKLIST) ═══════════ */}
      {statusModal && (() => {
        const st = statusModal.nextStatus;
        const isBlacklist = st === "Blacklisted";
        const isBlock = st === "Blocked";
        const isExEmp = st === "Ex-Employee";
        const iconBg = isBlacklist ? "#7f1d1d" : isBlock ? "#fef2f2" : isExEmp ? "var(--d-soft)" : "#fffbeb";
        const iconColor = isBlacklist ? "#ffffff" : isBlock ? "#dc2626" : isExEmp ? "var(--d-heading)" : "#d97706";
        const presets = isBlacklist
          ? [
              "Fraud / scam",
              "Data theft / confidentiality breach",
              "Severe misconduct",
              "Fake documents",
              "Legal / payment dispute",
            ]
          : isExEmp
          ? [
              "Resigned",
              "Better opportunity",
              "Contract ended",
              "Relocated",
              "Terminated",
            ]
          : [
              "Policy violation",
              "Pending compliance review",
              "Security concern",
              "Misconduct reported",
              "Contract / internship ended",
            ];

        return (
          <div className="swld-modal-backdrop" onClick={() => setStatusModal(null)}>
            <div
              className="swld-modal"
              style={{ maxWidth: 480 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="swld-modal-head">
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <div
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 10,
                      background: iconBg,
                      color: iconColor,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {isBlacklist ? (
                      <ShieldAlert size={17} />
                    ) : isBlock ? (
                      <ShieldOff size={17} />
                    ) : isExEmp ? (
                      <UserX size={17} />
                    ) : (
                      <Ban size={17} />
                    )}
                  </div>
                  <div>
                    <div className="swld-modal-title" style={{ fontSize: 15.5 }}>
                      {isExEmp ? "Mark as Ex-Employee" : isBlacklist ? "Blacklist Account" : `${st} Account`}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--d-muted)" }}>
                      {statusModal.item.name} ·{" "}
                      {isIntern ? statusModal.item.internCode : statusModal.item.empCode}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="swld-icon-btn"
                  onClick={() => setStatusModal(null)}
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={confirmStatusModal} style={{ display: "grid", gap: 14 }}>
                <div style={{ fontSize: 12.5, color: "var(--d-muted)", lineHeight: 1.55 }}>
                  If this user is currently logged in, they will be{" "}
                  <strong>immediately logged out</strong> and shown this reason on login attempts.
                </div>

                {(isExEmp || isBlacklist) && (
                  <div className="swld-form-grid">
                    <div className="swld-field">
                      <label className="swld-label">Exit / Relieving Date</label>
                      <input
                        className="swld-input"
                        type="date"
                        value={statusExitDate}
                        onChange={(e) => setStatusExitDate(e.target.value)}
                      />
                    </div>
                    {isExEmp && (
                      <div className="swld-field" style={{ justifyContent: "center" }}>
                        <label style={{ display: "inline-flex", alignItems: "center", gap: 8, cursor: "pointer", fontSize: 13, fontWeight: 600, marginTop: 18 }}>
                          <input
                            type="checkbox"
                            checked={statusRehire}
                            onChange={(e) => setStatusRehire(e.target.checked)}
                          />
                          Eligible for rehire
                        </label>
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: "var(--d-muted)", marginBottom: 6 }}>
                    Quick Reasons
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {presets.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        className="swld-btn swld-btn-ghost swld-btn-sm"
                        style={{ fontSize: 11.5, padding: "4px 9px" }}
                        onClick={() => setStatusReason(preset)}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="swld-field">
                  <label className="swld-label">
                    {isExEmp ? "Exit Reason *" : `Reason for ${st} *`}
                  </label>
                  <textarea
                    className="swld-textarea"
                    style={{ minHeight: 82 }}
                    placeholder={
                      isExEmp
                        ? "e.g. Resigned after notice period completion..."
                        : `Explain why this account is being ${st.toLowerCase()}...`
                    }
                    value={statusReason}
                    onChange={(e) => setStatusReason(e.target.value)}
                    required
                    autoFocus
                  />
                </div>

                <div className="swld-modal-foot" style={{ paddingTop: 10 }}>
                  <button
                    type="button"
                    className="swld-btn swld-btn-ghost"
                    onClick={() => setStatusModal(null)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className={`swld-btn ${isBlock || isBlacklist ? "swld-btn-danger" : "swld-btn-primary"}`}
                    style={
                      isBlacklist
                        ? { background: "#7f1d1d", borderColor: "#7f1d1d", color: "#fff" }
                        : st === "Suspended"
                        ? { background: "#d97706", borderColor: "#d97706", color: "#fff" }
                        : undefined
                    }
                  >
                    {isExEmp
                      ? "Save Ex-Employee"
                      : isBlacklist
                      ? "Blacklist Account"
                      : isBlock
                      ? "Block Account"
                      : "Suspend Account"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {deleteTarget && (
        <ConfirmDeleteModal
          title={`Move ${isIntern ? "Intern" : "Employee"} to Trash?`}
          itemLabel={`${deleteTarget.name} (${isIntern ? deleteTarget.internCode : deleteTarget.empCode})`}
          onConfirm={confirmDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}

