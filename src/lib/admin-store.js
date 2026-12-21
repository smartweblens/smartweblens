"use client";

import { useSyncExternalStore } from "react";

export const ADMIN_DB_KEY = "swl-admin-db-v1";
export const ADMIN_SESSION_KEY = "swl-admin-session-v1";
export const ADMIN_THEME_KEY = "swl-admin-theme";
const ADMIN_EVENT = "swl-admin-store-change";
const THEME_EVENT = "swl-admin-theme-change";

// All modules controlled by RBAC permission checkboxes
export const ADMIN_MODULES = [
  { id: "overview", label: "Dashboard", group: "Core" },
  { id: "leads", label: "Contact Leads", group: "CRM & Comms" },
  { id: "chat", label: "Groups & Chat", group: "CRM & Comms" },
  { id: "notices", label: "Notices", group: "CRM & Comms" },
  { id: "reminders", label: "Reminders", group: "CRM & Comms" },
  { id: "blogs", label: "Blog Manager", group: "Content" },
  { id: "employees", label: "Employees", group: "People" },
  { id: "interns", label: "Interns", group: "People" },
  { id: "documents", label: "Certificates / Docs", group: "People" },
  { id: "attendance", label: "Attendance", group: "HR & Ops" },
  { id: "salary", label: "Salary / Payroll", group: "HR & Ops" },
  { id: "work", label: "Work & Tasks", group: "HR & Ops" },
  { id: "activity", label: "Activity Log", group: "System" },
  { id: "settings", label: "Settings", group: "System" },
];

export const ALL_MODULE_IDS = ADMIN_MODULES.map((m) => m.id);

export const uid = (prefix = "id") =>
  `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

export const slugify = (text = "") =>
  text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");

export const generatePassword = (length = 10) => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789@#";
  let out = "";
  for (let i = 0; i < length; i++) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out;
};

export const todayISO = () => new Date().toISOString().slice(0, 10);
export const currentMonthISO = () => new Date().toISOString().slice(0, 7);

export const extractYear = (dateStr) => {
  const match = String(dateStr || "").match(/^(\d{4})/);
  return match ? match[1] : String(new Date().getFullYear());
};

export const formatPersonCode = (kind, dateStr, seqNum) => {
  const tag = kind === "intern" ? "INT" : "EMP";
  const year = extractYear(dateStr);
  return `SWL/${tag}/${year}/${String(seqNum).padStart(3, "0")}`;
};

export const replaceCodeYear = (code, dateStr) => {
  const year = extractYear(dateStr);
  if (/^SWL\/(INT|EMP)\/\d{4}\//.test(String(code || ""))) {
    return String(code).replace(/^SWL\/(INT|EMP)\/\d{4}\//, `SWL/$1/${year}/`);
  }
  return code;
};

export const formatTime = (iso) => {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
};

export const formatDate = (iso) => {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
};

export const getInitials = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("") || "SW";

export const exportToCSV = (filename, rows) => {
  if (!rows || !rows.length || typeof window === "undefined") return;
  const headers = Object.keys(rows[0]);
  const escapeCell = (val) => {
    const s = val == null ? "" : String(val);
    return `"${s.replace(/"/g, '""')}"`;
  };
  const csv = [
    headers.map(escapeCell).join(","),
    ...rows.map((row) => headers.map((h) => escapeCell(row[h])).join(",")),
  ].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

// Initial seed data (clearly demo accounts; super admin credentials editable in Settings)
export const DEFAULT_ADMIN_STATE = {
  settings: {
    companyName: "SmartWebLens",
    tagline: "Web, App & Custom Software Solutions",
    email: "info@smartweblens.in",
    phone: "+91 70701 74487",
    website: "www.smartweblens.in",
    address: "Fraser Road Area, Patna, Bihar 800001, India",
    signatoryName: "Director, SmartWebLens",
    signatoryTitle: "Authorized Signatory",
    adminEmail: "admin@smartweblens.in",
    adminPassword: "SwlAdmin@2024",
    adminName: "Super Admin",
  },
  employees: [
    {
      id: "emp_1",
      empCode: "SWL/EMP/2024/001",
      name: "Arjun Mehta",
      email: "arjun@smartweblens.in",
      loginId: "arjun.swl",
      password: "Arjun@123",
      phone: "9876543210",
      designation: "Senior Web Developer",
      department: "Engineering",
      salary: 42000,
      joinDate: "2024-03-10",
      status: "Active",
      bloodGroup: "B+",
      permissions: ["overview", "blogs", "work", "chat", "notices", "reminders", "attendance", "leads"],
    },
    {
      id: "emp_2",
      empCode: "SWL/EMP/2024/002",
      name: "Priya Sharma",
      email: "priya@smartweblens.in",
      loginId: "priya.swl",
      password: "Priya@123",
      phone: "9812345670",
      designation: "HR & Operations Lead",
      department: "HR & Ops",
      salary: 35000,
      joinDate: "2024-05-01",
      status: "Active",
      bloodGroup: "O+",
      permissions: [
        "overview",
        "employees",
        "interns",
        "documents",
        "attendance",
        "salary",
        "notices",
        "reminders",
        "chat",
      ],
    },
    {
      id: "emp_3",
      empCode: "SWL/EMP/2024/003",
      name: "Rohan Singh",
      email: "rohan@smartweblens.in",
      loginId: "rohan.swl",
      password: "Rohan@123",
      phone: "9700112233",
      designation: "UI/UX & Content Strategist",
      department: "Design & Content",
      salary: 30000,
      joinDate: "2024-07-15",
      status: "Active",
      bloodGroup: "A+",
      permissions: ["overview", "blogs", "leads", "chat", "notices", "reminders", "work", "attendance"],
    },
  ],
  interns: [
    {
      id: "int_1",
      internCode: "SWL/INT/2026/260",
      name: "Sneha Gupta",
      email: "sneha.intern@smartweblens.in",
      loginId: "sneha.int",
      password: "Sneha@123",
      phone: "9123456789",
      college: "Patna Women's College",
      track: "Web Development",
      mentor: "Arjun Mehta",
      stipend: 6000,
      startDate: "2026-10-01",
      endDate: "2027-01-31",
      progress: 78,
      status: "Active",
      bloodGroup: "AB+",
      permissions: ["overview", "work", "chat", "notices", "reminders", "attendance"],
    },
    {
      id: "int_2",
      internCode: "SWL/INT/2026/261",
      name: "Aman Raj",
      email: "aman.intern@smartweblens.in",
      loginId: "aman.int",
      password: "Aman@123",
      phone: "9098765432",
      college: "NIT Patna",
      track: "App Development",
      mentor: "Arjun Mehta",
      stipend: 8000,
      startDate: "2026-09-15",
      endDate: "2026-12-30",
      progress: 92,
      status: "Completed",
      bloodGroup: "O+",
      permissions: ["overview", "work", "chat", "notices", "attendance"],
    },
  ],
  blogs: [],
  leads: [
    {
      id: "lead_1",
      name: "Anand Kumar",
      email: "anand.school@example.com",
      phone: "9934501122",
      service: "Website Development",
      message: "Need a modern school website + admission portal in 5 days for our Boring Road campus.",
      source: "Contact Page",
      status: "New",
      priority: "High",
      assignedTo: "Arjun Mehta",
      notes: "Requested pricing for Standard plan.",
      createdAt: new Date(Date.now() - 3600 * 1000 * 5).toISOString(),
    },
    {
      id: "lead_2",
      name: "Ritesh Prasad",
      email: "ritesh.pharma@example.com",
      phone: "9835099887",
      service: "Android App Development",
      message: "Interested in a pharmacy ordering app with UPI payment integration.",
      source: "Home Modal",
      status: "In Progress",
      priority: "Medium",
      assignedTo: "Rohan Singh",
      notes: "Demo call scheduled.",
      createdAt: new Date(Date.now() - 3600 * 1000 * 28).toISOString(),
    },
    {
      id: "lead_3",
      name: "Kavita Sinha",
      email: "kavita.boutique@example.com",
      phone: "9431012345",
      service: "E-Commerce Website",
      message: "Looking for an online boutique store with COD and Razorpay checkout.",
      source: "Contact Page",
      status: "Converted",
      priority: "High",
      assignedTo: "Priya Sharma",
      notes: "Advance received, onboarding started.",
      createdAt: new Date(Date.now() - 3600 * 1000 * 72).toISOString(),
    },
  ],
  groups: [
    {
      id: "grp_general",
      name: "General Team",
      description: "Company-wide announcements & daily sync",
      members: ["Super Admin", "Arjun Mehta", "Priya Sharma", "Rohan Singh", "Sneha Gupta", "Aman Raj"],
      linkedLeadId: null,
      createdAt: new Date(Date.now() - 86400000 * 10).toISOString(),
    },
    {
      id: "grp_dev",
      name: "Web & App Squad",
      description: "Active sprint discussion & deployments",
      members: ["Super Admin", "Arjun Mehta", "Sneha Gupta", "Aman Raj"],
      linkedLeadId: null,
      createdAt: new Date(Date.now() - 86400000 * 4).toISOString(),
    },
  ],
  messages: [
    {
      id: "msg_1",
      groupId: "grp_general",
      sender: "Super Admin",
      role: "Admin",
      text: "Welcome to SmartWebLens internal group chat! Use groups instead of WhatsApp for all client lead discussions.",
      tag: "Update",
      createdAt: new Date(Date.now() - 3600 * 1000 * 8).toISOString(),
    },
    {
      id: "msg_2",
      groupId: "grp_general",
      sender: "Priya Sharma",
      role: "HR & Operations Lead",
      text: "Reminder: Please mark your daily attendance before 10:30 AM.",
      tag: "Urgent",
      createdAt: new Date(Date.now() - 3600 * 1000 * 3).toISOString(),
    },
    {
      id: "msg_3",
      groupId: "grp_dev",
      sender: "Arjun Mehta",
      role: "Senior Web Developer",
      text: "Blog navbar and footer updates are live. Next up: school portal wireframes.",
      tag: "Task",
      createdAt: new Date(Date.now() - 3600 * 1000 * 2).toISOString(),
    },
  ],
  notices: [
    {
      id: "not_1",
      title: "Monthly Team Review — Saturday 4:00 PM",
      category: "Event",
      audience: "All",
      pinned: true,
      body: "All employees and interns should prepare a 3-minute progress update covering completed tasks, client deliverables, and blockers.",
      author: "Super Admin",
      createdAt: new Date(Date.now() - 3600 * 1000 * 12).toISOString(),
    },
    {
      id: "not_2",
      title: "Updated Attendance & Leave Policy",
      category: "Policy",
      audience: "Employees Only",
      pinned: false,
      body: "Planned leaves should be communicated at least 2 days in advance in the General Team group.",
      author: "Priya Sharma",
      createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    },
  ],
  reminders: [
    {
      id: "rem_1",
      title: "Follow up with Anand Kumar (School Portal)",
      date: todayISO(),
      time: "18:00",
      priority: "High",
      category: "Follow-up",
      assignedTo: "Arjun Mehta",
      done: false,
    },
    {
      id: "rem_2",
      title: "Issue Aman Raj internship certificate",
      date: todayISO(),
      time: "19:30",
      priority: "Medium",
      category: "Deadline",
      assignedTo: "Priya Sharma",
      done: false,
    },
  ],
  attendance: {},
  salaryRecords: [],
  tasks: [
    {
      id: "tsk_1",
      title: "Design school admission portal hero",
      description: "Create responsive hero banner and inquiry flow for Boring Road client.",
      assignee: "Rohan Singh",
      priority: "High",
      category: "Design",
      dueDate: todayISO(),
      status: "In Progress",
      createdAt: new Date(Date.now() - 86400000).toISOString(),
    },
    {
      id: "tsk_2",
      title: "Build pharmacy app checkout UI",
      description: "Implement UPI + COD screen prototypes.",
      assignee: "Aman Raj",
      priority: "High",
      category: "Development",
      dueDate: todayISO(),
      status: "Review",
      createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    },
    {
      id: "tsk_3",
      title: "Publish SEO article on 5-day launch",
      description: "Draft and publish new blog post targeting Patna startups.",
      assignee: "Sneha Gupta",
      priority: "Medium",
      category: "Content",
      dueDate: todayISO(),
      status: "To Do",
      createdAt: new Date(Date.now() - 3600 * 1000 * 10).toISOString(),
    },
    {
      id: "tsk_4",
      title: "Update contact number & domain",
      description: "Switch site references to smartweblens.in & 7070174487.",
      assignee: "Arjun Mehta",
      priority: "Low",
      category: "Maintenance",
      dueDate: todayISO(),
      status: "Done",
      createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
    },
  ],
  documents: [],
  activity: [
    {
      id: "act_1",
      actor: "Super Admin",
      type: "System",
      message: "SmartWebLens Admin Console initialized with sample workspace data.",
      createdAt: new Date(Date.now() - 3600 * 1000 * 6).toISOString(),
    },
  ],
};

// Cached snapshots for useSyncExternalStore stability
let cachedDbRaw = null;
let cachedDbVal = DEFAULT_ADMIN_STATE;
let cachedSessionRaw = null;
let cachedSessionVal = null;

const emitStoreChange = () => {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(ADMIN_EVENT));
  }
};

export const readAdminDB = () => {
  if (typeof window === "undefined") return DEFAULT_ADMIN_STATE;
  try {
    const raw = window.localStorage.getItem(ADMIN_DB_KEY);
    if (!raw) {
      cachedDbRaw = null;
      cachedDbVal = DEFAULT_ADMIN_STATE;
      return DEFAULT_ADMIN_STATE;
    }
    if (raw === cachedDbRaw) return cachedDbVal;
    const parsed = JSON.parse(raw);
    const migratedEmployees = (parsed.employees || DEFAULT_ADMIN_STATE.employees).map((e, idx) => {
      if (e.empCode && /^SWL-EMP-/i.test(e.empCode)) {
        const num = e.empCode.replace(/[^0-9]/g, "") || String(idx + 1);
        return { ...e, empCode: formatPersonCode("employee", e.joinDate, Number(num)) };
      }
      return e;
    });
    const migratedInterns = (parsed.interns || DEFAULT_ADMIN_STATE.interns).map((i, idx) => {
      if (i.internCode && /^SWL-INT-/i.test(i.internCode)) {
        return { ...i, internCode: formatPersonCode("intern", i.startDate, 260 + idx) };
      }
      return i;
    });
    cachedDbRaw = raw;
    cachedDbVal = {
      ...DEFAULT_ADMIN_STATE,
      ...parsed,
      employees: migratedEmployees,
      interns: migratedInterns,
      settings: { ...DEFAULT_ADMIN_STATE.settings, ...(parsed.settings || {}) },
    };
    return cachedDbVal;
  } catch {
    return DEFAULT_ADMIN_STATE;
  }
};

export const writeAdminDB = (nextState) => {
  if (typeof window === "undefined") return;
  try {
    const raw = JSON.stringify(nextState);
    window.localStorage.setItem(ADMIN_DB_KEY, raw);
    cachedDbRaw = raw;
    cachedDbVal = nextState;
    emitStoreChange();
  } catch {
    // Ignore storage quota errors
  }
};

export const updateAdminDB = (updater, logEntry = null) => {
  const current = readAdminDB();
  const next = typeof updater === "function" ? updater(current) : { ...current, ...updater };
  if (logEntry) {
    const newLog = {
      id: uid("act"),
      actor: logEntry.actor || "Admin",
      type: logEntry.type || "Update",
      message: logEntry.message,
      createdAt: new Date().toISOString(),
    };
    next.activity = [newLog, ...(next.activity || [])].slice(0, 120);
  }
  writeAdminDB(next);
  return next;
};

// Public contact form bridge -> pushes directly into Admin Contact Leads
export const savePublicLead = ({ name, email, phone, service, message, source = "Website Form" }) => {
  if (typeof window === "undefined") return;
  updateAdminDB(
    (db) => ({
      ...db,
      leads: [
        {
          id: uid("lead"),
          name: name || "Website Visitor",
          email: email || "",
          phone: phone || "",
          service: service || "General Inquiry",
          message: message || "",
          source,
          status: "New",
          priority: "Medium",
          assignedTo: "Unassigned",
          notes: "",
          createdAt: new Date().toISOString(),
        },
        ...(db.leads || []),
      ],
    }),
    {
      actor: name || "Website Visitor",
      type: "Lead",
      message: `New inquiry from ${name || "Visitor"} (${service || "General Inquiry"}) via ${source}.`,
    }
  );
};

// Read custom published blogs for public /blog & /blog/[slug]
export const getPublishedCustomBlogs = () => {
  if (typeof window === "undefined") return [];
  const db = readAdminDB();
  return (db.blogs || []).filter((b) => b.status === "Published");
};

// Session management
export const readSession = () => {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(ADMIN_SESSION_KEY);
    if (!raw) {
      cachedSessionRaw = null;
      cachedSessionVal = null;
      return null;
    }
    if (raw === cachedSessionRaw) return cachedSessionVal;
    cachedSessionRaw = raw;
    cachedSessionVal = JSON.parse(raw);
    return cachedSessionVal;
  } catch {
    return null;
  }
};

export const writeSession = (session) => {
  if (typeof window === "undefined") return;
  try {
    if (!session) {
      window.localStorage.removeItem(ADMIN_SESSION_KEY);
      cachedSessionRaw = null;
      cachedSessionVal = null;
    } else {
      const raw = JSON.stringify(session);
      window.localStorage.setItem(ADMIN_SESSION_KEY, raw);
      cachedSessionRaw = raw;
      cachedSessionVal = session;
    }
    emitStoreChange();
  } catch {
    // Ignore storage errors
  }
};

// Authenticate Super Admin, Employee, or Intern (optionally restricted by allowedTypes)
export const authenticateUser = (identifier, password, allowedTypes = ["admin", "employee", "intern"]) => {
  const db = readAdminDB();
  const idClean = (identifier || "").trim().toLowerCase();
  const pwd = password || "";
  const canType = (t) => !allowedTypes || allowedTypes.includes(t);

  // 1. Check Super Admin
  const { adminEmail, adminPassword, adminName } = db.settings;
  if (
    canType("admin") &&
    (idClean === adminEmail.toLowerCase() || idClean === "admin" || idClean === "superadmin") &&
    pwd === adminPassword
  ) {
    const session = {
      id: "super_admin",
      name: adminName || "Super Admin",
      email: adminEmail,
      loginId: adminEmail,
      role: "Super Admin",
      userType: "admin",
      permissions: ALL_MODULE_IDS,
      loggedInAt: new Date().toISOString(),
    };
    writeSession(session);
    updateAdminDB((prev) => prev, {
      actor: session.name,
      type: "Auth",
      message: `${session.name} logged into Admin Console.`,
    });
    return { ok: true, session };
  }

  // 2. Check Employees
  const emp = (db.employees || []).find(
    (e) =>
      e.email.toLowerCase() === idClean ||
      (e.loginId && e.loginId.toLowerCase() === idClean) ||
      (e.empCode && e.empCode.toLowerCase() === idClean)
  );
  if (emp) {
    if (!canType("employee")) {
      return { ok: false, error: "Employees please use the Team Login portal (/login)." };
    }
    if (emp.status !== "Active") {
      return { ok: false, error: "This employee account is currently inactive." };
    }
    if (emp.password === pwd) {
      const session = {
        id: emp.id,
        name: emp.name,
        email: emp.email,
        loginId: emp.loginId,
        role: emp.designation || "Employee",
        userType: "employee",
        permissions: emp.permissions?.length ? emp.permissions : ["overview"],
        loggedInAt: new Date().toISOString(),
      };
      writeSession(session);
      updateAdminDB((prev) => prev, {
        actor: session.name,
        type: "Auth",
        message: `Employee ${session.name} (${emp.empCode}) logged in.`,
      });
      return { ok: true, session };
    }
  }

  // 3. Check Interns
  const intern = (db.interns || []).find(
    (i) =>
      i.email.toLowerCase() === idClean ||
      (i.loginId && i.loginId.toLowerCase() === idClean) ||
      (i.internCode && i.internCode.toLowerCase() === idClean)
  );
  if (intern) {
    if (!canType("intern")) {
      return { ok: false, error: "Interns please use the Team Login portal (/login)." };
    }
    if (intern.status === "Dropped") {
      return { ok: false, error: "This intern account has been deactivated." };
    }
    if (intern.password === pwd) {
      const session = {
        id: intern.id,
        name: intern.name,
        email: intern.email,
        loginId: intern.loginId,
        role: `Intern · ${intern.track}`,
        userType: "intern",
        permissions: intern.permissions?.length ? intern.permissions : ["overview"],
        loggedInAt: new Date().toISOString(),
      };
      writeSession(session);
      updateAdminDB((prev) => prev, {
        actor: session.name,
        type: "Auth",
        message: `Intern ${session.name} (${intern.internCode}) logged in.`,
      });
      return { ok: true, session };
    }
  }

  return { ok: false, error: "Invalid ID / Email or password. Please check and try again." };
};

export const canAccess = (session, moduleId) => {
  if (!session) return false;
  if (session.userType === "admin") return true;
  return Array.isArray(session.permissions) && session.permissions.includes(moduleId);
};

// Reactive hooks using React 19 useSyncExternalStore
const subscribeAdmin = (cb) => {
  window.addEventListener("storage", cb);
  window.addEventListener(ADMIN_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(ADMIN_EVENT, cb);
  };
};

export const useAdminDB = () =>
  useSyncExternalStore(subscribeAdmin, readAdminDB, () => DEFAULT_ADMIN_STATE);

export const useAdminSession = () =>
  useSyncExternalStore(subscribeAdmin, readSession, () => null);

// Shared theme hook (synced with /swladmin login page)
const subscribeTheme = (cb) => {
  window.addEventListener("storage", cb);
  window.addEventListener(THEME_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(THEME_EVENT, cb);
  };
};

const getThemeSnapshot = () => {
  try {
    const saved = window.localStorage.getItem(ADMIN_THEME_KEY);
    return saved === "light" || saved === "dark" ? saved : "dark";
  } catch {
    return "dark";
  }
};

export const setAdminTheme = (next) => {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ADMIN_THEME_KEY, next);
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(new Event(THEME_EVENT));
};

export const useAdminTheme = () =>
  useSyncExternalStore(subscribeTheme, getThemeSnapshot, () => "dark");

