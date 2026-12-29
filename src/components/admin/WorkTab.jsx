"use client";

import React, { useMemo, useState } from "react";
import {
  Briefcase,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderGit2,
  Globe,
  HardDrive,
  LayoutGrid,
  Link2,
  List,
  Mail,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Tag,
  Trash2,
  User,
  X,
} from "lucide-react";
import {
  appendTrashItem,
  extractYear,
  formatClientCode,
  formatDate,
  replaceClientCodeYear,
  todayISO,
  uid,
  updateAdminDB,
} from "@/lib/admin-store";
import ConfirmDeleteModal from "./ConfirmDeleteModal";

const COLUMNS = ["To Do", "In Progress", "Review", "Done"];
const CLIENT_STATUSES = [
  "Pending Verification",
  "Active",
  "Completed",
  "On Hold",
  "Archived",
  "Blacklisted",
];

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
const PRESET_TAGS = [
  "#OldClient",
  "#Paid",
  "#RepeatCustomer",
  "#Maintenance",
  "#PendingPayment",
  "#VIP",
];

const safeExternalHref = (raw) => {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (/^javascript:/i.test(s) || /^data:/i.test(s)) return "";
  if (/^https?:\/\//i.test(s)) return s;
  return `https://${s}`;
};

const normalizeTag = (raw) => {
  const clean = String(raw || "")
    .trim()
    .replace(/^#+/, "")
    .replace(/\s+/g, "");
  return clean ? `#${clean}` : "";
};

const toWhatsAppHref = (phone) => {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  const full = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${full}`;
};

const getNextClientCode = (clients = [], dateStr = todayISO()) => {
  const year = extractYear(dateStr);
  const regex = new RegExp(`^CL-${year}-(\\d+)$`, "i");
  let max = 0;
  for (const c of clients) {
    const m = String(c.clientId || "").match(regex);
    if (m) {
      const n = Number(m[1]);
      if (n > max) max = n;
    }
  }
  return formatClientCode(dateStr, max + 1);
};

const emptyClientForm = (clients = []) => {
  const startDate = todayISO();
  return {
    id: null,
    clientId: getNextClientCode(clients, startDate),
    companyName: "",
    contactName: "",
    contactPhone: "",
    contactEmail: "",
    website: "",
    gstNumber: "",
    address: "",
    logoDataUrl: "",
    projectName: "",
    projectType: "Business Website",
    startDate,
    completionDate: "",
    status: "Active",
    githubUrl: "",
    driveUrl: "",
    invoiceUrl: "",
    tags: [],
    notes: "",
  };
};

export default function WorkTab({ db, session, notify, onCreateInvoice }) {
  const [section, setSection] = useState("tasks"); // "tasks" | "clients"

  // ── Task Board State ──
  const [view, setView] = useState("kanban");
  const [modalOpen, setModalOpen] = useState(false);
  const [assigneeFilter, setAssigneeFilter] = useState("All");
  const [form, setForm] = useState({
    title: "",
    description: "",
    assignee: db.employees?.[0]?.name || session?.name || "Super Admin",
    priority: "Medium",
    category: "Development",
    dueDate: todayISO(),
    status: "To Do",
  });

  // ── Clients & Projects Archive State ──
  const [clientView, setClientView] = useState("cards"); // "cards" | "table"
  const [clientModalOpen, setClientModalOpen] = useState(false);
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkLabel, setLinkLabel] = useState("");
  const [linkEmail, setLinkEmail] = useState("");
  const [sendingEmailToken, setSendingEmailToken] = useState("");
  const [copiedToken, setCopiedToken] = useState("");
  const [clientForm, setClientForm] = useState(() => emptyClientForm(db.clients || []));
  const [customTagInput, setCustomTagInput] = useState("");
  const [clientSearch, setClientSearch] = useState("");
  const [yearFilter, setYearFilter] = useState("All");
  const [typeFilter, setTypeFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [tagFilter, setTagFilter] = useState("All");
  const [clientToDelete, setClientToDelete] = useState(null);
  const [blacklistModal, setBlacklistModal] = useState(null);
  const [blacklistReason, setBlacklistReason] = useState("");

  const staffNames = Array.from(
    new Set([
      db.settings?.adminName || "Super Admin",
      ...(db.employees || []).map((e) => e.name),
      ...(db.interns || []).map((i) => i.name),
    ])
  );

  const tasks = (db.tasks || []).filter(
    (t) => assigneeFilter === "All" || t.assignee === assigneeFilter
  );

  const clients = useMemo(() => db.clients || [], [db.clients]);
  const onboardingLinks = useMemo(
    () => (db.onboardingLinks || []).filter((l) => (l.kind || "client") === "client"),
    [db.onboardingLinks]
  );

  const availableYears = useMemo(() => {
    const years = new Set();
    for (const c of clients) {
      if (c.startDate) years.add(extractYear(c.startDate));
      const m = String(c.clientId || "").match(/^CL-(\d{4})-/i);
      if (m) years.add(m[1]);
    }
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [clients]);

  const availableTags = useMemo(() => {
    const set = new Set(PRESET_TAGS);
    for (const c of clients) {
      for (const t of c.tags || []) {
        const norm = normalizeTag(t);
        if (norm) set.add(norm);
      }
    }
    return Array.from(set);
  }, [clients]);

  const filteredClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    return clients.filter((c) => {
      if (statusFilter !== "All" && c.status !== statusFilter) return false;
      if (typeFilter !== "All" && c.projectType !== typeFilter) return false;
      if (yearFilter !== "All") {
        const startYr = c.startDate ? extractYear(c.startDate) : "";
        const idMatch = String(c.clientId || "").match(/^CL-(\d{4})-/i);
        const idYr = idMatch ? idMatch[1] : "";
        if (startYr !== yearFilter && idYr !== yearFilter) return false;
      }
      if (tagFilter !== "All") {
        const tags = (c.tags || []).map((t) => normalizeTag(t).toLowerCase());
        if (!tags.includes(tagFilter.toLowerCase())) return false;
      }
      if (!q) return true;
      const haystack = [
        c.clientId,
        c.companyName,
        c.contactName,
        c.contactPhone,
        c.contactEmail,
        c.website,
        c.projectName,
        c.projectType,
        c.status,
        ...(c.tags || []),
        c.notes,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [clients, clientSearch, yearFilter, typeFilter, statusFilter, tagFilter]);

  const clientCounts = useMemo(() => {
    const counts = {
      total: clients.length,
      "Pending Verification": 0,
      Active: 0,
      Completed: 0,
      "On Hold": 0,
      Archived: 0,
      Blacklisted: 0,
    };
    for (const c of clients) {
      if (counts[c.status] !== undefined) counts[c.status] += 1;
    }
    return counts;
  }, [clients]);

  // ── Task Handlers ──
  const addTask = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    updateAdminDB(
      (prev) => ({
        ...prev,
        tasks: [
          {
            id: uid("tsk"),
            ...form,
            createdAt: new Date().toISOString(),
          },
          ...(prev.tasks || []),
        ],
      }),
      { actor: session?.name, type: "Work", message: `Assigned task "${form.title}" to ${form.assignee}.` }
    );
    setForm({ ...form, title: "", description: "" });
    setModalOpen(false);
    notify("Task created!");
  };

  const moveStatus = (id, status) => {
    updateAdminDB((prev) => ({
      ...prev,
      tasks: (prev.tasks || []).map((t) => (t.id === id ? { ...t, status } : t)),
    }));
  };

  const removeTask = (id) => {
    updateAdminDB((prev) => ({
      ...prev,
      tasks: (prev.tasks || []).filter((t) => t.id !== id),
    }));
    notify("Task deleted");
  };

  // ── Client Archive Handlers ──
  const openAddClient = () => {
    setClientForm(emptyClientForm(clients));
    setCustomTagInput("");
    setClientModalOpen(true);
  };

  const openEditClient = (client) => {
    setClientForm({
      ...emptyClientForm(clients),
      ...client,
      tags: Array.isArray(client.tags) ? client.tags.map(normalizeTag).filter(Boolean) : [],
    });
    setCustomTagInput("");
    setClientModalOpen(true);
  };

  const toggleFormTag = (tag) => {
    const norm = normalizeTag(tag);
    if (!norm) return;
    setClientForm((prev) => {
      const exists = prev.tags.some((t) => t.toLowerCase() === norm.toLowerCase());
      return {
        ...prev,
        tags: exists
          ? prev.tags.filter((t) => t.toLowerCase() !== norm.toLowerCase())
          : [...prev.tags, norm],
      };
    });
  };

  const addCustomTag = () => {
    const norm = normalizeTag(customTagInput);
    if (!norm) return;
    setClientForm((prev) => {
      if (prev.tags.some((t) => t.toLowerCase() === norm.toLowerCase())) return prev;
      return { ...prev, tags: [...prev.tags, norm] };
    });
    setCustomTagInput("");
  };

  const saveClient = (e) => {
    e.preventDefault();
    if (!clientForm.companyName.trim()) return;
    const isEdit = Boolean(clientForm.id);
    const pendingTag = normalizeTag(customTagInput);
    const finalTags = pendingTag
      ? Array.from(new Set([...clientForm.tags, pendingTag]))
      : clientForm.tags;

    const record = {
      ...clientForm,
      id: clientForm.id || uid("cl"),
      clientId: clientForm.clientId.trim().toUpperCase() || getNextClientCode(clients, clientForm.startDate),
      companyName: clientForm.companyName.trim(),
      contactName: clientForm.contactName.trim(),
      contactPhone: clientForm.contactPhone.trim(),
      contactEmail: clientForm.contactEmail.trim(),
      website: clientForm.website.trim(),
      projectName: clientForm.projectName.trim(),
      githubUrl: clientForm.githubUrl.trim(),
      driveUrl: clientForm.driveUrl.trim(),
      invoiceUrl: clientForm.invoiceUrl.trim(),
      tags: finalTags,
      notes: clientForm.notes.trim(),
      updatedAt: new Date().toISOString(),
      createdAt: clientForm.createdAt || new Date().toISOString(),
    };

    updateAdminDB(
      (prev) => ({
        ...prev,
        clients: isEdit
          ? (prev.clients || []).map((c) => (c.id === record.id ? record : c))
          : [record, ...(prev.clients || [])],
      }),
      {
        actor: session?.name,
        type: "Client",
        message: `${isEdit ? "Updated" : "Added"} client ${record.clientId} — ${record.companyName}.`,
      }
    );

    setClientModalOpen(false);
    setCustomTagInput("");
    notify(isEdit ? "Client updated!" : `Client ${record.clientId} saved!`);
  };

  const updateClientStatus = (id, status) => {
    if (status === "Blacklisted") {
      const target = clients.find((c) => c.id === id);
      if (target) {
        setBlacklistReason(target.blacklistReason || "");
        setBlacklistModal(target);
        return;
      }
    }
    updateAdminDB((prev) => ({
      ...prev,
      clients: (prev.clients || []).map((c) =>
        c.id === id
          ? {
              ...c,
              status,
              blacklistReason: status === "Blacklisted" ? c.blacklistReason || "" : "",
              updatedAt: new Date().toISOString(),
            }
          : c
      ),
    }));
  };

  const confirmBlacklistClient = (e) => {
    e.preventDefault();
    const target = blacklistModal;
    const clean = blacklistReason.trim();
    if (!target) return;
    if (!clean) {
      notify("Please enter a reason to blacklist this company");
      return;
    }
    updateAdminDB(
      (prev) => ({
        ...prev,
        clients: (prev.clients || []).map((c) =>
          c.id === target.id
            ? {
                ...c,
                status: "Blacklisted",
                blacklistReason: clean,
                blacklistedAt: new Date().toISOString(),
                blacklistedBy: session?.name || "Admin",
                updatedAt: new Date().toISOString(),
              }
            : c
        ),
      }),
      {
        actor: session?.name,
        type: "Client",
        message: `Blacklisted company ${target.clientId} — ${target.companyName} (Reason: ${clean}).`,
      }
    );
    setBlacklistModal(null);
    setBlacklistReason("");
    notify(`${target.companyName} marked as Blacklisted`);
  };

  const removeClient = (client) => {
    setClientToDelete(client);
  };

  const confirmRemoveClient = () => {
    const client = clientToDelete;
    if (!client) return;
    updateAdminDB(
      (prev) => ({
        ...prev,
        clients: (prev.clients || []).filter((c) => c.id !== client.id),
        trash: appendTrashItem(prev, {
          entity: "clients",
          label: client.companyName || "Client",
          sublabel: [client.clientId, client.contactName, client.contactPhone]
            .filter(Boolean)
            .join(" · "),
          record: client,
          deletedBy: session?.name || "Admin",
        }),
      }),
      {
        actor: session?.name,
        type: "Client",
        message: `Moved client ${client.clientId} — ${client.companyName} to Trash.`,
      }
    );
    setClientToDelete(null);
    notify(`Moved "${client.companyName}" to Trash (restore anytime in 30 days)`);
  };

  const approvePendingClient = (client) => {
    const assignedCode =
      client.clientId && client.clientId !== "PENDING"
        ? client.clientId
        : getNextClientCode(clients, client.startDate || todayISO());
    updateAdminDB(
      (prev) => ({
        ...prev,
        clients: (prev.clients || []).map((c) =>
          c.id === client.id
            ? {
                ...c,
                clientId: assignedCode,
                status: "Active",
                updatedAt: new Date().toISOString(),
              }
            : c
        ),
      }),
      {
        actor: session?.name,
        type: "Client",
        message: `Approved client ${client.companyName} and assigned ID ${assignedCode}.`,
      }
    );
    notify(`Approved! Assigned ${assignedCode}`);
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
          kind: "client",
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
    const expires = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000); // 7 days expiry
    const emailToSend = linkEmail.trim().toLowerCase();
    const labelClean = linkLabel.trim();
    const newLink = {
      token,
      kind: "client",
      label: labelClean,
      createdBy: session?.name || "Super Admin",
      createdAt: now.toISOString(),
      expiresAt: expires.toISOString(),
      used: false,
      usedAt: null,
      submittedClientId: null,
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
        type: "Client",
        message: `Generated 7-day one-time onboarding link${newLink.label ? ` for ${newLink.label}` : ""}.`,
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
      notify("Onboarding link generated & copied!");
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

  const priorityClass = (p) =>
    p === "High" ? "swld-badge-danger" : p === "Medium" ? "swld-badge-warn" : "swld-badge-neutral";

  const statusBadgeClass = (s) => {
    if (s === "Pending Verification") return "swld-badge-warn";
    if (s === "Active") return "swld-badge-info";
    if (s === "Completed") return "swld-badge-success";
    if (s === "On Hold") return "swld-badge-warn";
    if (s === "Blacklisted") return "swld-badge-danger";
    return "swld-badge-neutral";
  };

  const resetClientFilters = () => {
    setClientSearch("");
    setYearFilter("All");
    setTypeFilter("All");
    setStatusFilter("All");
    setTagFilter("All");
  };

  return (
    <div>
      {/* Top Section Switcher: Tasks Board | Clients & Projects */}
      <div className="swld-card" style={{ marginBottom: 18 }}>
        <div className="swld-toolbar" style={{ marginBottom: 0 }}>
          <div className="swld-tabs">
            <button
              type="button"
              className={`swld-tab ${section === "tasks" ? "active" : ""}`}
              onClick={() => setSection("tasks")}
            >
              <LayoutGrid size={13} style={{ display: "inline", marginRight: 5 }} />
              Tasks Board ({(db.tasks || []).length})
            </button>
            <button
              type="button"
              className={`swld-tab ${section === "clients" ? "active" : ""}`}
              onClick={() => setSection("clients")}
            >
              <Briefcase size={13} style={{ display: "inline", marginRight: 5 }} />
              Clients &amp; Projects ({clients.length})
            </button>
          </div>

          {section === "tasks" ? (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <select
                className="swld-select"
                style={{ width: 165 }}
                value={assigneeFilter}
                onChange={(e) => setAssigneeFilter(e.target.value)}
              >
                <option value="All">All Members</option>
                {staffNames.map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
              <div className="swld-tabs">
                <button type="button" className={`swld-tab ${view === "kanban" ? "active" : ""}`} onClick={() => setView("kanban")}>
                  <LayoutGrid size={13} style={{ display: "inline", marginRight: 4 }} /> Board
                </button>
                <button type="button" className={`swld-tab ${view === "list" ? "active" : ""}`} onClick={() => setView("list")}>
                  <List size={13} style={{ display: "inline", marginRight: 4 }} /> List
                </button>
              </div>
              <button type="button" className="swld-btn swld-btn-primary swld-btn-sm" onClick={() => setModalOpen(true)}>
                <Plus size={14} /> New Task
              </button>
            </div>
          ) : section === "clients" ? (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <div className="swld-tabs">
                <button
                  type="button"
                  className={`swld-tab ${clientView === "cards" ? "active" : ""}`}
                  onClick={() => setClientView("cards")}
                >
                  <LayoutGrid size={13} style={{ display: "inline", marginRight: 4 }} /> Cards
                </button>
                <button
                  type="button"
                  className={`swld-tab ${clientView === "table" ? "active" : ""}`}
                  onClick={() => setClientView("table")}
                >
                  <List size={13} style={{ display: "inline", marginRight: 4 }} /> Table
                </button>
              </div>
              <button
                type="button"
                className="swld-btn swld-btn-ghost swld-btn-sm"
                onClick={() => setLinkModalOpen(true)}
              >
                <Link2 size={14} /> Generate Client Form Link
              </button>
              <button type="button" className="swld-btn swld-btn-primary swld-btn-sm" onClick={openAddClient}>
                <Plus size={14} /> Add Client / Project
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {/* ═══════════ SECTION 1: EXISTING TASKS BOARD ═══════════ */}
      {section === "tasks" && (
        view === "kanban" ? (
          <div className="swld-kanban">
            {COLUMNS.map((col) => {
              const colTasks = tasks.filter((t) => t.status === col);
              return (
                <div key={col} className="swld-kanban-col">
                  <div className="swld-kanban-col-head">
                    <span>{col}</span>
                    <span className="swld-badge swld-badge-neutral">{colTasks.length}</span>
                  </div>
                  {colTasks.map((t) => (
                    <div key={t.id} className="swld-task-card">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                        <span className={`swld-badge ${priorityClass(t.priority)}`}>{t.priority}</span>
                        <button
                          type="button"
                          onClick={() => removeTask(t.id)}
                          style={{ background: "none", border: "none", color: "var(--d-danger)", cursor: "pointer", padding: 2 }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                      <div style={{ fontWeight: 700, fontSize: 13.5, color: "var(--d-heading)" }}>{t.title}</div>
                      {t.description && (
                        <div style={{ fontSize: 12, color: "var(--d-muted)", lineHeight: 1.45 }}>{t.description}</div>
                      )}
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--d-subtle)" }}>
                        <span>{t.assignee}</span>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
                          <Calendar size={10} /> {formatDate(t.dueDate)}
                        </span>
                      </div>
                      <select
                        className="swld-select"
                        style={{ padding: "5px 8px", fontSize: 11.5 }}
                        value={t.status}
                        onChange={(e) => moveStatus(t.id, e.target.value)}
                      >
                        {COLUMNS.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="swld-card">
            <div className="swld-table-wrap">
              <table className="swld-table">
                <thead>
                  <tr>
                    <th>Task</th>
                    <th>Assignee</th>
                    <th>Priority</th>
                    <th>Due</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {tasks.map((t) => (
                    <tr key={t.id}>
                      <td>
                        <div style={{ fontWeight: 700, color: "var(--d-heading)" }}>{t.title}</div>
                        <div style={{ fontSize: 11.5, color: "var(--d-subtle)" }}>{t.category}</div>
                      </td>
                      <td>{t.assignee}</td>
                      <td><span className={`swld-badge ${priorityClass(t.priority)}`}>{t.priority}</span></td>
                      <td>{formatDate(t.dueDate)}</td>
                      <td>
                        <select
                          className="swld-select"
                          style={{ width: 130, padding: "5px 8px", fontSize: 12 }}
                          value={t.status}
                          onChange={(e) => moveStatus(t.id, e.target.value)}
                        >
                          {COLUMNS.map((c) => (
                            <option key={c}>{c}</option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <button type="button" className="swld-btn swld-btn-danger swld-btn-sm" onClick={() => removeTask(t.id)}>
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}

      {/* ═══════════ SECTION 2: CLIENTS & PROJECTS ARCHIVE ═══════════ */}
      {section === "clients" && (
        <div>
          {/* Summary KPI Row */}
          <div className="swld-kpi-grid" style={{ marginBottom: 16 }}>
            <div className="swld-kpi">
              <div>
                <div className="swld-kpi-label">Total Clients</div>
                <div className="swld-kpi-value">{clientCounts.total}</div>
              </div>
              <div className="swld-kpi-icon"><Building2 size={20} /></div>
            </div>
            <div className="swld-kpi" style={{ cursor: "pointer" }} onClick={() => setStatusFilter("Pending Verification")}>
              <div>
                <div className="swld-kpi-label">Pending Approval</div>
                <div className="swld-kpi-value">{clientCounts["Pending Verification"]}</div>
              </div>
              <div className="swld-kpi-icon" style={{ background: "var(--d-warn-soft)", color: "var(--d-warn)" }}>
                <CheckCircle2 size={20} />
              </div>
            </div>
            <div className="swld-kpi">
              <div>
                <div className="swld-kpi-label">Active Projects</div>
                <div className="swld-kpi-value">{clientCounts.Active}</div>
              </div>
              <div className="swld-kpi-icon"><Briefcase size={20} /></div>
            </div>
            <div className="swld-kpi">
              <div>
                <div className="swld-kpi-label">Completed / Archived</div>
                <div className="swld-kpi-value">{clientCounts.Completed + clientCounts.Archived}</div>
              </div>
              <div className="swld-kpi-icon"><Globe size={20} /></div>
            </div>
          </div>

          {/* Search & Filters */}
          <div className="swld-card" style={{ marginBottom: 18 }}>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              <div className="swld-search-wrap" style={{ minWidth: 220, flex: 2 }}>
                <Search size={15} />
                <input
                  className="swld-input"
                  placeholder="Search Client ID, company, contact, project, tag, notes..."
                  value={clientSearch}
                  onChange={(e) => setClientSearch(e.target.value)}
                />
              </div>
              <select
                className="swld-select"
                style={{ width: 125 }}
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
              >
                <option value="All">All Years</option>
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>{yr}</option>
                ))}
              </select>
              <select
                className="swld-select"
                style={{ width: 175 }}
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
              >
                <option value="All">All Work Types</option>
                {PROJECT_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              <select
                className="swld-select"
                style={{ width: 140 }}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="All">All Status</option>
                {CLIENT_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <select
                className="swld-select"
                style={{ width: 155 }}
                value={tagFilter}
                onChange={(e) => setTagFilter(e.target.value)}
              >
                <option value="All">All Tags</option>
                {availableTags.map((tg) => (
                  <option key={tg} value={tg}>{tg}</option>
                ))}
              </select>
              {(clientSearch || yearFilter !== "All" || typeFilter !== "All" || statusFilter !== "All" || tagFilter !== "All") && (
                <button type="button" className="swld-btn swld-btn-ghost swld-btn-sm" onClick={resetClientFilters}>
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Empty State */}
          {filteredClients.length === 0 ? (
            <div className="swld-card" style={{ textAlign: "center", padding: "40px 20px" }}>
              <Building2 size={32} style={{ color: "var(--d-subtle)", margin: "0 auto 10px" }} />
              <div style={{ fontWeight: 700, color: "var(--d-heading)", fontSize: 15 }}>
                {clients.length === 0 ? "No clients added yet" : "No clients match your filters"}
              </div>
              <div style={{ fontSize: 13, color: "var(--d-muted)", margin: "6px 0 16px" }}>
                {clients.length === 0
                  ? "Store company details, Client ID (CL-2024-001), project links, tags, and remarks here."
                  : "Try resetting your filters or searching with a different keyword."}
              </div>
              {clients.length === 0 ? (
                <button type="button" className="swld-btn swld-btn-primary swld-btn-sm" onClick={openAddClient}>
                  <Plus size={14} /> Add First Client
                </button>
              ) : (
                <button type="button" className="swld-btn swld-btn-ghost swld-btn-sm" onClick={resetClientFilters}>
                  Reset Filters
                </button>
              )}
            </div>
          ) : clientView === "cards" ? (
            <div className="swld-grid-2">
              {filteredClients.map((c) => {
                const webHref = safeExternalHref(c.website);
                const gitHref = safeExternalHref(c.githubUrl);
                const driveHref = safeExternalHref(c.driveUrl);
                const invHref = safeExternalHref(c.invoiceUrl);
                const waHref = toWhatsAppHref(c.contactPhone);

                return (
                  <div key={c.id} className="swld-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    {/* Card Header */}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
                      <div style={{ display: "flex", alignItems: "flex-start", gap: 10, minWidth: 0 }}>
                        {c.logoDataUrl && (
                          <img
                            src={c.logoDataUrl}
                            alt={c.companyName}
                            style={{
                              width: 44,
                              height: 44,
                              borderRadius: 10,
                              objectFit: "contain",
                              background: "#ffffff",
                              border: "1px solid var(--d-border)",
                              padding: 3,
                              flexShrink: 0,
                            }}
                          />
                        )}
                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 4 }}>
                            <span
                              className="swld-badge swld-badge-teal"
                              style={{ fontFamily: "ui-monospace, monospace", letterSpacing: "0.02em" }}
                            >
                              {c.clientId}
                            </span>
                            <span
                              className={`swld-badge ${statusBadgeClass(c.status)}`}
                              style={c.status === "Blacklisted" ? { background: "#7f1d1d", color: "#fff" } : undefined}
                            >
                              {c.status}
                            </span>
                          </div>
                          <div style={{ fontFamily: "var(--font-head)", fontSize: 16.5, fontWeight: 800, color: "var(--d-heading)" }}>
                            {c.companyName}
                          </div>
                          {(c.projectName || c.projectType) && (
                            <div style={{ fontSize: 12.5, color: "var(--d-muted)", marginTop: 2 }}>
                              <strong>{c.projectName || c.projectType}</strong>
                              {c.projectName && c.projectType ? ` · ${c.projectType}` : ""}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="swld-row-actions">
                        {onCreateInvoice && (
                          <button
                            type="button"
                            className="swld-btn swld-btn-ghost swld-btn-sm"
                            style={{ padding: "5px 8px" }}
                            onClick={() => onCreateInvoice(c)}
                            title="Create Invoice for this client"
                          >
                            <FileSpreadsheet size={13} /> Invoice
                          </button>
                        )}
                        <button type="button" className="swld-icon-btn" style={{ width: 32, height: 32 }} onClick={() => openEditClient(c)} title="Edit">
                          <Pencil size={14} />
                        </button>
                        {c.status !== "Blacklisted" && (
                          <button
                            type="button"
                            className="swld-btn swld-btn-sm"
                            style={{ padding: "6px 8px", background: "#7f1d1d", color: "#fff" }}
                            onClick={() => {
                              setBlacklistReason(c.blacklistReason || "");
                              setBlacklistModal(c);
                            }}
                            title="Blacklist company"
                          >
                            <ShieldAlert size={13} />
                          </button>
                        )}
                        <button type="button" className="swld-btn swld-btn-danger swld-btn-sm" style={{ padding: "6px 8px" }} onClick={() => removeClient(c)} title="Delete">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    {c.status === "Pending Verification" && (
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 8,
                          flexWrap: "wrap",
                          padding: "9px 12px",
                          borderRadius: 10,
                          background: "var(--d-warn-soft)",
                          border: "1px solid rgba(245, 158, 11, 0.25)",
                          fontSize: 12.5,
                        }}
                      >
                        <span style={{ fontWeight: 700, color: "var(--d-warn)" }}>
                          New onboarding submission — review and approve
                        </span>
                        <button
                          type="button"
                          className="swld-btn swld-btn-primary swld-btn-sm"
                          onClick={() => approvePendingClient(c)}
                        >
                          <CheckCircle2 size={13} /> Approve &amp; Assign ID
                        </button>
                      </div>
                    )}

                    {/* Contact + Domain Info */}
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 6,
                        padding: "10px 12px",
                        borderRadius: 11,
                        background: "var(--d-soft)",
                        fontSize: 12.5,
                        color: "var(--d-text)",
                      }}
                    >
                      {c.contactName && (
                        <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                          <User size={13} style={{ color: "var(--d-teal-text)", flexShrink: 0 }} />
                          <span><strong>{c.contactName}</strong></span>
                        </div>
                      )}
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
                        {c.contactPhone && (
                          <a href={`tel:${c.contactPhone}`} style={{ display: "inline-flex", alignItems: "center", gap: 5, color: "var(--d-text)", textDecoration: "none" }}>
                            <Phone size={12} style={{ color: "var(--d-teal-text)" }} /> {c.contactPhone}
                          </a>
                        )}
                        {waHref && (
                          <a href={waHref} target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: 5, color: "var(--d-success)", textDecoration: "none", fontWeight: 600 }}>
                            <MessageCircle size={12} /> WhatsApp
                          </a>
                        )}
                        {c.contactEmail && (
                          <a href={`mailto:${c.contactEmail}`} style={{ display: "inline-flex", alignItems: "center", gap: 5, color: "var(--d-text)", textDecoration: "none" }}>
                            <Mail size={12} style={{ color: "var(--d-teal-text)" }} /> {c.contactEmail}
                          </a>
                        )}
                      </div>
                      {webHref && (
                        <a
                          href={webHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "var(--d-teal-text)", textDecoration: "none", fontWeight: 600, wordBreak: "break-all" }}
                        >
                          <Globe size={12} /> {c.website} <ExternalLink size={11} />
                        </a>
                      )}
                      {c.gstNumber && (
                        <div style={{ fontSize: 12, color: "var(--d-muted)", fontFamily: "ui-monospace, monospace" }}>
                          GST: <strong style={{ color: "var(--d-text)" }}>{c.gstNumber}</strong>
                        </div>
                      )}
                      {c.status === "Blacklisted" && c.blacklistReason && (
                        <div
                          style={{
                            padding: "8px 10px",
                            borderRadius: 8,
                            background: "#fef2f2",
                            border: "1px solid #fecaca",
                            color: "#991b1b",
                            fontSize: 12,
                            fontWeight: 600,
                          }}
                        >
                          <ShieldAlert size={12} style={{ display: "inline", marginRight: 5 }} />
                          Blacklisted: {c.blacklistReason}
                        </div>
                      )}
                      {c.address && (
                        <div style={{ display: "flex", alignItems: "flex-start", gap: 6, fontSize: 12, color: "var(--d-muted)" }}>
                          <MapPin size={12} style={{ color: "var(--d-teal-text)", marginTop: 2, flexShrink: 0 }} />
                          <span>{c.address}</span>
                        </div>
                      )}
                    </div>

                    {/* Dates + Status Quick Select */}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: 12, color: "var(--d-muted)" }}>
                      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                        {c.startDate && (
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                            <Calendar size={12} /> Start: <strong style={{ color: "var(--d-text)" }}>{formatDate(c.startDate)}</strong>
                          </span>
                        )}
                        {c.completionDate && (
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                            Done: <strong style={{ color: "var(--d-text)" }}>{formatDate(c.completionDate)}</strong>
                          </span>
                        )}
                      </div>
                      <select
                        className="swld-select"
                        style={{ width: 122, padding: "5px 8px", fontSize: 11.5 }}
                        value={c.status}
                        onChange={(e) => updateClientStatus(c.id, e.target.value)}
                      >
                        {CLIENT_STATUSES.map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </div>

                    {/* Important Files / Links */}
                    {(gitHref || driveHref || invHref) && (
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        {gitHref && (
                          <a href={gitHref} target="_blank" rel="noopener noreferrer" className="swld-btn swld-btn-ghost swld-btn-sm" style={{ textDecoration: "none" }}>
                            <FolderGit2 size={13} /> GitHub
                          </a>
                        )}
                        {driveHref && (
                          <a href={driveHref} target="_blank" rel="noopener noreferrer" className="swld-btn swld-btn-ghost swld-btn-sm" style={{ textDecoration: "none" }}>
                            <HardDrive size={13} /> Drive Assets
                          </a>
                        )}
                        {invHref && (
                          <a href={invHref} target="_blank" rel="noopener noreferrer" className="swld-btn swld-btn-ghost swld-btn-sm" style={{ textDecoration: "none" }}>
                            <FileText size={13} /> Invoice PDF
                          </a>
                        )}
                      </div>
                    )}

                    {/* Tags */}
                    {Array.isArray(c.tags) && c.tags.length > 0 && (
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {c.tags.map((tg) => (
                          <button
                            key={tg}
                            type="button"
                            onClick={() => setTagFilter(tg)}
                            className="swld-badge swld-badge-teal"
                            style={{ border: "none", cursor: "pointer" }}
                            title={`Filter by ${tg}`}
                          >
                            {tg}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Notes / Remarks */}
                    {c.notes && (
                      <div
                        style={{
                          fontSize: 12.5,
                          lineHeight: 1.55,
                          color: "var(--d-muted)",
                          borderTop: "1px dashed var(--d-border-strong)",
                          paddingTop: 10,
                          whiteSpace: "pre-wrap",
                        }}
                      >
                        <strong style={{ color: "var(--d-text)" }}>Notes: </strong>
                        {c.notes}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="swld-card">
              <div className="swld-table-wrap">
                <table className="swld-table">
                  <thead>
                    <tr>
                      <th>Client ID</th>
                      <th>Company &amp; Project</th>
                      <th>Contact</th>
                      <th>Dates</th>
                      <th>Status</th>
                      <th>Links &amp; Tags</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredClients.map((c) => {
                      const webHref = safeExternalHref(c.website);
                      const gitHref = safeExternalHref(c.githubUrl);
                      const driveHref = safeExternalHref(c.driveUrl);
                      const invHref = safeExternalHref(c.invoiceUrl);
                      return (
                        <tr key={c.id}>
                          <td style={{ fontFamily: "ui-monospace, monospace", fontWeight: 700, color: "var(--d-teal-text)", whiteSpace: "nowrap" }}>
                            {c.clientId}
                          </td>
                          <td>
                            <div style={{ fontWeight: 700, color: "var(--d-heading)" }}>{c.companyName}</div>
                            <div style={{ fontSize: 12, color: "var(--d-muted)" }}>
                              {c.projectName || c.projectType}
                            </div>
                            {webHref && (
                              <a href={webHref} target="_blank" rel="noopener noreferrer" style={{ fontSize: 11.5, color: "var(--d-teal-text)", textDecoration: "none" }}>
                                {c.website}
                              </a>
                            )}
                          </td>
                          <td style={{ fontSize: 12.5 }}>
                            {c.contactName && <div style={{ fontWeight: 600, color: "var(--d-text)" }}>{c.contactName}</div>}
                            {c.contactPhone && <div style={{ color: "var(--d-muted)" }}>{c.contactPhone}</div>}
                            {c.contactEmail && <div style={{ color: "var(--d-subtle)", fontSize: 11.5 }}>{c.contactEmail}</div>}
                          </td>
                          <td style={{ fontSize: 12, whiteSpace: "nowrap" }}>
                            <div>{formatDate(c.startDate) || "—"}</div>
                            {c.completionDate && <div style={{ color: "var(--d-subtle)" }}>→ {formatDate(c.completionDate)}</div>}
                          </td>
                          <td>
                            <select
                              className="swld-select"
                              style={{ width: 122, padding: "5px 8px", fontSize: 12 }}
                              value={c.status}
                              onChange={(e) => updateClientStatus(c.id, e.target.value)}
                            >
                              {CLIENT_STATUSES.map((s) => (
                                <option key={s}>{s}</option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginBottom: c.tags?.length ? 5 : 0 }}>
                              {gitHref && <a href={gitHref} target="_blank" rel="noopener noreferrer" className="swld-badge swld-badge-neutral" style={{ textDecoration: "none" }}>GitHub</a>}
                              {driveHref && <a href={driveHref} target="_blank" rel="noopener noreferrer" className="swld-badge swld-badge-neutral" style={{ textDecoration: "none" }}>Drive</a>}
                              {invHref && <a href={invHref} target="_blank" rel="noopener noreferrer" className="swld-badge swld-badge-neutral" style={{ textDecoration: "none" }}>Invoice</a>}
                            </div>
                            <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                              {(c.tags || []).map((tg) => (
                                <span key={tg} className="swld-badge swld-badge-teal" style={{ fontSize: 10.5 }}>{tg}</span>
                              ))}
                            </div>
                          </td>
                          <td>
                            <div className="swld-row-actions">
                              {c.status === "Pending Verification" && (
                                <button
                                  type="button"
                                  className="swld-btn swld-btn-primary swld-btn-sm"
                                  onClick={() => approvePendingClient(c)}
                                  title="Approve & Assign Client ID"
                                >
                                  <CheckCircle2 size={13} /> Approve
                                </button>
                              )}
                              <button type="button" className="swld-btn swld-btn-ghost swld-btn-sm" onClick={() => openEditClient(c)}>
                                <Pencil size={13} />
                              </button>
                              <button type="button" className="swld-btn swld-btn-danger swld-btn-sm" onClick={() => removeClient(c)}>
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
          )}
        </div>
      )}

      {/* ═══════════ MODAL: CREATE WORK TASK ═══════════ */}
      {modalOpen && (
        <div className="swld-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="swld-modal" style={{ maxWidth: 540 }} onClick={(e) => e.stopPropagation()}>
            <div className="swld-modal-head">
              <div className="swld-modal-title">Create Work Task</div>
              <button type="button" className="swld-icon-btn" onClick={() => setModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={addTask}>
              <div className="swld-form-grid">
                <div className="swld-field swld-col-span-2">
                  <label className="swld-label">Task Title *</label>
                  <input className="swld-input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Assign To</label>
                  <select className="swld-select" value={form.assignee} onChange={(e) => setForm({ ...form, assignee: e.target.value })}>
                    {staffNames.map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </div>
                <div className="swld-field">
                  <label className="swld-label">Priority</label>
                  <select className="swld-select" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                    <option>Low</option>
                    <option>Medium</option>
                    <option>High</option>
                  </select>
                </div>
                <div className="swld-field">
                  <label className="swld-label">Category</label>
                  <select className="swld-select" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                    <option>Development</option>
                    <option>Design</option>
                    <option>Content</option>
                    <option>SEO</option>
                    <option>Client Support</option>
                  </select>
                </div>
                <div className="swld-field">
                  <label className="swld-label">Due Date</label>
                  <input className="swld-input" type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
                </div>
                <div className="swld-field swld-col-span-2">
                  <label className="swld-label">Description</label>
                  <textarea className="swld-textarea" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                </div>
              </div>
              <div className="swld-modal-foot">
                <button type="button" className="swld-btn swld-btn-ghost" onClick={() => setModalOpen(false)}>Cancel</button>
                <button type="submit" className="swld-btn swld-btn-primary">Create Task</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ═══════════ MODAL: ADD / EDIT CLIENT & PROJECT ═══════════ */}
      {clientModalOpen && (
        <div className="swld-modal-backdrop" onClick={() => setClientModalOpen(false)}>
          <div className="swld-modal" style={{ maxWidth: 740 }} onClick={(e) => e.stopPropagation()}>
            <div className="swld-modal-head">
              <div className="swld-modal-title">
                {clientForm.id ? `Edit Client — ${clientForm.clientId}` : "Add Client & Project Record"}
              </div>
              <button type="button" className="swld-icon-btn" onClick={() => setClientModalOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={saveClient}>
              <div style={{ fontSize: 11.5, fontWeight: 800, color: "var(--d-teal-text)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10 }}>
                1. Client &amp; Company Details
              </div>
              <div className="swld-form-grid" style={{ marginBottom: 18 }}>
                <div className="swld-field">
                  <label className="swld-label">Client ID (Unique Code)</label>
                  <div style={{ display: "flex", gap: 6 }}>
                    <input
                      className="swld-input"
                      style={{ fontFamily: "ui-monospace, monospace" }}
                      placeholder="CL-2024-001"
                      value={clientForm.clientId}
                      onChange={(e) => setClientForm({ ...clientForm, clientId: e.target.value })}
                    />
                    <button
                      type="button"
                      className="swld-btn swld-btn-ghost swld-btn-sm"
                      onClick={() =>
                        setClientForm((prev) => ({
                          ...prev,
                          clientId: getNextClientCode(clients, prev.startDate),
                        }))
                      }
                      title="Generate next Client ID"
                    >
                      <RefreshCw size={14} />
                    </button>
                  </div>
                </div>
                <div className="swld-field">
                  <label className="swld-label">Company Name *</label>
                  <input
                    className="swld-input"
                    required
                    placeholder="e.g. Acme Retail Pvt Ltd"
                    value={clientForm.companyName}
                    onChange={(e) => setClientForm({ ...clientForm, companyName: e.target.value })}
                  />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Contact Person Name</label>
                  <input
                    className="swld-input"
                    placeholder="e.g. Rajesh Sharma"
                    value={clientForm.contactName}
                    onChange={(e) => setClientForm({ ...clientForm, contactName: e.target.value })}
                  />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Phone / WhatsApp</label>
                  <input
                    className="swld-input"
                    placeholder="e.g. 9876543210"
                    value={clientForm.contactPhone}
                    onChange={(e) => setClientForm({ ...clientForm, contactPhone: e.target.value })}
                  />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Email</label>
                  <input
                    className="swld-input"
                    type="email"
                    placeholder="client@company.com"
                    value={clientForm.contactEmail}
                    onChange={(e) => setClientForm({ ...clientForm, contactEmail: e.target.value })}
                  />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Domain / Website URL</label>
                  <input
                    className="swld-input"
                    placeholder="https://example.com"
                    value={clientForm.website}
                    onChange={(e) => setClientForm({ ...clientForm, website: e.target.value })}
                  />
                </div>
                <div className="swld-field">
                  <label className="swld-label">GST Number (Optional)</label>
                  <input
                    className="swld-input"
                    style={{ textTransform: "uppercase" }}
                    placeholder="e.g. 10AAAAA0000A1Z5"
                    value={clientForm.gstNumber || ""}
                    onChange={(e) => setClientForm({ ...clientForm, gstNumber: e.target.value })}
                  />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Business Address (Optional)</label>
                  <input
                    className="swld-input"
                    placeholder="Full billing / office address"
                    value={clientForm.address || ""}
                    onChange={(e) => setClientForm({ ...clientForm, address: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ fontSize: 11.5, fontWeight: 800, color: "var(--d-teal-text)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10 }}>
                2. Project &amp; Work Details
              </div>
              <div className="swld-form-grid" style={{ marginBottom: 18 }}>
                <div className="swld-field">
                  <label className="swld-label">Project Name</label>
                  <input
                    className="swld-input"
                    placeholder="e.g. Online Store Redesign"
                    value={clientForm.projectName}
                    onChange={(e) => setClientForm({ ...clientForm, projectName: e.target.value })}
                  />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Work / Project Type</label>
                  <select
                    className="swld-select"
                    value={clientForm.projectType}
                    onChange={(e) => setClientForm({ ...clientForm, projectType: e.target.value })}
                  >
                    {PROJECT_TYPES.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div className="swld-field">
                  <label className="swld-label">Start Date</label>
                  <input
                    className="swld-input"
                    type="date"
                    value={clientForm.startDate}
                    onChange={(e) => {
                      const nextDate = e.target.value;
                      setClientForm((prev) => ({
                        ...prev,
                        startDate: nextDate,
                        clientId: prev.id ? prev.clientId : replaceClientCodeYear(prev.clientId, nextDate),
                      }));
                    }}
                  />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Completion Date</label>
                  <input
                    className="swld-input"
                    type="date"
                    value={clientForm.completionDate}
                    onChange={(e) => setClientForm({ ...clientForm, completionDate: e.target.value })}
                  />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Project Status</label>
                  <select
                    className="swld-select"
                    value={clientForm.status}
                    onChange={(e) => setClientForm({ ...clientForm, status: e.target.value })}
                  >
                    {CLIENT_STATUSES.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </div>
                {clientForm.status === "Blacklisted" && (
                  <div className="swld-field swld-col-span-2">
                    <label className="swld-label">Blacklist Reason</label>
                    <input
                      className="swld-input"
                      placeholder="e.g. Non-payment, fraud, dispute..."
                      value={clientForm.blacklistReason || ""}
                      onChange={(e) => setClientForm({ ...clientForm, blacklistReason: e.target.value })}
                    />
                  </div>
                )}
                <div className="swld-field">
                  <label className="swld-label">GitHub Code Link</label>
                  <input
                    className="swld-input"
                    placeholder="https://github.com/..."
                    value={clientForm.githubUrl}
                    onChange={(e) => setClientForm({ ...clientForm, githubUrl: e.target.value })}
                  />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Google Drive Folder Link (Design/Assets)</label>
                  <input
                    className="swld-input"
                    placeholder="https://drive.google.com/..."
                    value={clientForm.driveUrl}
                    onChange={(e) => setClientForm({ ...clientForm, driveUrl: e.target.value })}
                  />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Invoice PDF Link</label>
                  <input
                    className="swld-input"
                    placeholder="https://drive.google.com/.../invoice.pdf"
                    value={clientForm.invoiceUrl}
                    onChange={(e) => setClientForm({ ...clientForm, invoiceUrl: e.target.value })}
                  />
                </div>
              </div>

              <div style={{ fontSize: 11.5, fontWeight: 800, color: "var(--d-teal-text)", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10 }}>
                3. Tags &amp; Notes / Remarks
              </div>
              <div className="swld-field" style={{ marginBottom: 14 }}>
                <label className="swld-label" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                  <Tag size={12} /> Quick Tags (click to toggle)
                </label>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
                  {PRESET_TAGS.map((tg) => {
                    const active = clientForm.tags.some((t) => t.toLowerCase() === tg.toLowerCase());
                    return (
                      <button
                        key={tg}
                        type="button"
                        onClick={() => toggleFormTag(tg)}
                        className={`swld-badge ${active ? "swld-badge-teal" : "swld-badge-neutral"}`}
                        style={{
                          cursor: "pointer",
                          border: active ? "1px solid var(--d-teal)" : "1px solid var(--d-border)",
                          padding: "5px 10px",
                          fontSize: 12,
                        }}
                      >
                        {tg}
                      </button>
                    );
                  })}
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    className="swld-input"
                    placeholder="Custom tag (e.g. #Referral) and press Enter"
                    value={customTagInput}
                    onChange={(e) => setCustomTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addCustomTag();
                      }
                    }}
                  />
                  <button type="button" className="swld-btn swld-btn-ghost swld-btn-sm" onClick={addCustomTag}>
                    Add Tag
                  </button>
                </div>
                {clientForm.tags.length > 0 && (
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
                    {clientForm.tags.map((tg) => (
                      <span
                        key={tg}
                        className="swld-badge swld-badge-teal"
                        style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 9px" }}
                      >
                        {tg}
                        <button
                          type="button"
                          onClick={() => toggleFormTag(tg)}
                          style={{ background: "none", border: "none", color: "inherit", cursor: "pointer", padding: 0, display: "inline-flex" }}
                          aria-label={`Remove ${tg}`}
                        >
                          <X size={11} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="swld-field">
                <label className="swld-label">Notes / Remarks</label>
                <textarea
                  className="swld-textarea"
                  placeholder="Client feedback, payment history, and future project requirements..."
                  value={clientForm.notes}
                  onChange={(e) => setClientForm({ ...clientForm, notes: e.target.value })}
                />
              </div>

              <div className="swld-modal-foot">
                <button type="button" className="swld-btn swld-btn-ghost" onClick={() => setClientModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="swld-btn swld-btn-primary">
                  {clientForm.id ? "Save Changes" : "Save Client"}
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
                <div className="swld-modal-title">Generate Client Form Link</div>
                <div style={{ fontSize: 12.5, color: "var(--d-muted)", marginTop: 2 }}>
                  Each link is <strong>one-time use</strong> and expires automatically after <strong>7 days</strong>.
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
                placeholder="Client name / label (optional)"
                value={linkLabel}
                onChange={(e) => setLinkLabel(e.target.value)}
              />
              <input
                className="swld-input"
                type="email"
                placeholder="Client email to auto-send (optional)"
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

            {onboardingLinks.length === 0 ? (
              <div style={{ padding: 24, textAlign: "center", color: "var(--d-subtle)", fontSize: 13, background: "var(--d-soft)", borderRadius: 12 }}>
                No onboarding links generated yet. Create one above to share with your client.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10, maxHeight: 360, overflowY: "auto" }}>
                {onboardingLinks.map((lnk) => {
                  const meta = getLinkStatusMeta(lnk);
                  const url = getOnboardingUrl(lnk.token);
                  const waText = encodeURIComponent(
                    `Hello! Please fill out this secure form to share your company details with SmartWebLens (One-time link, valid for 7 days):\n${url}`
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
                        <div
                          style={{
                            fontFamily: "ui-monospace, monospace",
                            fontSize: 11.5,
                            color: "var(--d-muted)",
                            wordBreak: "break-all",
                          }}
                        >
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

      {clientToDelete && (
        <ConfirmDeleteModal
          title="Move Client to Trash?"
          itemLabel={`${clientToDelete.clientId || "Client"} — ${clientToDelete.companyName}`}
          onConfirm={confirmRemoveClient}
          onCancel={() => setClientToDelete(null)}
        />
      )}

      {blacklistModal && (
        <div className="swld-modal-backdrop" onClick={() => setBlacklistModal(null)}>
          <div
            className="swld-modal"
            style={{ maxWidth: 460 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="swld-modal-head">
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 10,
                    background: "#7f1d1d",
                    color: "#ffffff",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <ShieldAlert size={17} />
                </div>
                <div>
                  <div className="swld-modal-title" style={{ fontSize: 15.5 }}>
                    Blacklist Company
                  </div>
                  <div style={{ fontSize: 12, color: "var(--d-muted)" }}>
                    {blacklistModal.companyName} · {blacklistModal.clientId}
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="swld-icon-btn"
                onClick={() => setBlacklistModal(null)}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={confirmBlacklistClient} style={{ display: "grid", gap: 14 }}>
              <div style={{ fontSize: 12.5, color: "var(--d-muted)", lineHeight: 1.55 }}>
                This company will be flagged with a red <strong>Blacklisted</strong> alert across Client records, Quotations, and Invoices.
              </div>
              <div>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: "var(--d-muted)", marginBottom: 6 }}>
                  Quick Reasons
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {[
                    "Non-payment / defaulted",
                    "Fraud / scam",
                    "Abusive behavior",
                    "Chargeback / legal dispute",
                    "Unethical request",
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className="swld-btn swld-btn-ghost swld-btn-sm"
                      style={{ fontSize: 11.5, padding: "4px 9px" }}
                      onClick={() => setBlacklistReason(preset)}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
              <div className="swld-field">
                <label className="swld-label">Reason for Blacklisting *</label>
                <textarea
                  className="swld-textarea"
                  style={{ minHeight: 82 }}
                  placeholder="Describe why this company is blacklisted..."
                  value={blacklistReason}
                  onChange={(e) => setBlacklistReason(e.target.value)}
                  required
                  autoFocus
                />
              </div>
              <div className="swld-modal-foot" style={{ paddingTop: 10 }}>
                <button
                  type="button"
                  className="swld-btn swld-btn-ghost"
                  onClick={() => setBlacklistModal(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="swld-btn swld-btn-danger"
                  style={{ background: "#7f1d1d", borderColor: "#7f1d1d", color: "#fff" }}
                >
                  Blacklist Company
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
