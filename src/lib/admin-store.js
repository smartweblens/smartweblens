"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import {
  claimTabLock,
  releaseTabLock,
} from "@/lib/tab-guard";
import {
  ADMIN_MODULES,
  ALL_MODULE_IDS,
  COMPANY_DEPARTMENTS,
  DEFAULT_ADMIN_STATE,
  EMPLOYEE_DESIGNATIONS,
  EMPTY_ADMIN_STATE,
  EXTRA_PERMISSIONS,
  INTERN_TRACKS,
  currentMonthISO,
  docTypeTag,
  extractYear,
  formatClientCode,
  formatDocRef,
  formatInvoiceNo,
  formatPersonCode,
  formatQuotationNo,
  generatePassword,
  inferDepartmentFromRole,
  normalizeDocRef,
  replaceClientCodeYear,
  replaceCodeYear,
  replaceDocRefYear,
  slugify,
  todayISO,
  uid,
} from "@/lib/admin-defaults";

export {
  ADMIN_MODULES,
  ALL_MODULE_IDS,
  COMPANY_DEPARTMENTS,
  DEFAULT_ADMIN_STATE,
  EMPLOYEE_DESIGNATIONS,
  EMPTY_ADMIN_STATE,
  EXTRA_PERMISSIONS,
  INTERN_TRACKS,
  currentMonthISO,
  docTypeTag,
  extractYear,
  formatClientCode,
  formatDocRef,
  formatInvoiceNo,
  formatPersonCode,
  formatQuotationNo,
  generatePassword,
  inferDepartmentFromRole,
  normalizeDocRef,
  replaceClientCodeYear,
  replaceCodeYear,
  replaceDocRefYear,
  slugify,
  todayISO,
  uid,
};

export const ADMIN_THEME_KEY = "swl-admin-theme";
const THEME_EVENT = "swl-admin-theme-change";

// ── Pure In-Memory Store Backed 100% by Supabase API (No localStorage business data) ──
let memoryDb = EMPTY_ADMIN_STATE;
let memorySession = null;
let memoryMeta = {
  loaded: false,
  configured: true,
  syncing: false,
  error: "",
  revoked: null,
};

const applyRevokedState = (data = {}) => {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  pendingPatch = {};
  memorySession = null;
  memoryDb = EMPTY_ADMIN_STATE;
  memoryMeta = {
    loaded: true,
    configured: true,
    syncing: false,
    error: "",
    revoked: {
      status: data.status || "Suspended",
      reason: String(data.reason || "").trim(),
      message: data.error || "Your account is no longer active.",
    },
  };
  notifyListeners();
};

export const clearRevokedState = () => {
  if (!memoryMeta.revoked) return;
  memoryMeta = { ...memoryMeta, revoked: null };
  notifyListeners();
};

const listeners = new Set();
const notifyListeners = () => {
  listeners.forEach((fn) => fn());
};

const subscribe = (cb) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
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

// Resize & compress uploaded image (photo / signature) into a compact base64 Data URL
export const compressImageToDataUrl = (
  file,
  { maxW = 320, maxH = 320, mime = "image/jpeg", quality = 0.82 } = {}
) =>
  new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith("image/")) {
      reject(new Error("Please choose a valid image file (PNG, JPG, or WebP)."));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Could not load image."));
      img.onload = () => {
        let { width, height } = img;
        const scale = Math.min(1, maxW / width, maxH / height);
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (mime === "image/jpeg") {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, width, height);
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL(mime, quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });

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

export const readAdminDB = () => memoryDb;
export const readSession = () => memorySession;

export const TRASH_RETENTION_DAYS = 30;
const TRASH_MAX_ITEMS = 120;

export const pruneExpiredTrash = (items = []) => {
  const cutoff = Date.now() - TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000;
  return (Array.isArray(items) ? items : [])
    .filter((t) => {
      if (!t || !t.id || !t.entity || !t.record) return false;
      const ts = Date.parse(t.deletedAt || "");
      return !Number.isFinite(ts) || ts >= cutoff;
    })
    .slice(0, TRASH_MAX_ITEMS);
};

export const appendTrashItem = (
  prev,
  { entity, label, sublabel = "", record, deletedBy = "Admin" }
) => {
  if (!entity || !record) return pruneExpiredTrash(prev?.trash || []);
  const entry = {
    id: uid("tr"),
    entity, // "clients" | "employees" | "interns" | "quotations" | "invoices"
    label: String(label || "Deleted record"),
    sublabel: String(sublabel || ""),
    record,
    deletedBy: String(deletedBy || "Admin"),
    deletedAt: new Date().toISOString(),
  };
  return pruneExpiredTrash([entry, ...(prev?.trash || [])]);
};

export const restoreTrashRecord = (prev, trashItem) => {
  if (!trashItem || !trashItem.entity || !trashItem.record) return prev;
  const entity = trashItem.entity;
  const existing = Array.isArray(prev?.[entity]) ? prev[entity] : [];
  const alreadyExists = existing.some((x) => x?.id === trashItem.record.id);
  return {
    ...prev,
    [entity]: alreadyExists ? existing : [trashItem.record, ...existing],
    trash: (prev?.trash || []).filter((t) => t.id !== trashItem.id),
  };
};

// Debounced sync queue so rapid typing (like bonus/deduction inputs) saves cleanly to Supabase
let pendingPatch = {};
let saveTimer = null;
let flushInFlight = false;
let fullRefreshInFlight = false;
let chatSyncInFlight = false;
let noticesSyncInFlight = false;
let remindersSyncInFlight = false;
let mutationVersion = 0;
let lastChatVersion = "";
let lastChatSignature = "";
let lastNoticesVersion = "";
let lastNoticesSignature = "";
let lastRemindersVersion = "";
let lastRemindersSignature = "";

const computeChatSignature = (groups = [], messages = []) => {
  try {
    return JSON.stringify({ g: groups, m: messages });
  } catch {
    return `${groups.length}:${messages.length}:${Date.now()}`;
  }
};

const computeNoticesSignature = (notices = []) => {
  try {
    return JSON.stringify(notices);
  } catch {
    return `${notices.length}:${Date.now()}`;
  }
};

const computeRemindersSignature = (reminders = []) => {
  try {
    return JSON.stringify(reminders);
  } catch {
    return `${reminders.length}:${Date.now()}`;
  }
};

const flushPatchToServer = async () => {
  if (flushInFlight) return;
  const keys = Object.keys(pendingPatch);
  if (keys.length === 0) return;
  const payload = pendingPatch;
  pendingPatch = {};
  const touchesChat =
    Object.prototype.hasOwnProperty.call(payload, "groups") ||
    Object.prototype.hasOwnProperty.call(payload, "messages");
  const touchesNotices = Object.prototype.hasOwnProperty.call(payload, "notices");
  const touchesReminders = Object.prototype.hasOwnProperty.call(payload, "reminders");

  flushInFlight = true;
  memoryMeta = { ...memoryMeta, syncing: true, error: "" };
  notifyListeners();

  try {
    const res = await fetch("/api/admin/state", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ state: payload }),
      credentials: "same-origin",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (data.revoked) {
        applyRevokedState(data);
        return;
      }
      memoryMeta = {
        ...memoryMeta,
        syncing: false,
        configured: data.configured !== false,
        error: data.error || "Failed to save to database.",
      };
      notifyListeners();
      return;
    }
    if (data.state) {
      const queuedKeys = Object.keys(pendingPatch);
      if (queuedKeys.length === 0) {
        memoryDb = data.state;
      } else {
        // Keep newer local edits that happened while this PUT was in flight
        const merged = { ...data.state };
        for (const k of queuedKeys) {
          merged[k] = pendingPatch[k];
        }
        memoryDb = merged;
      }
      if (touchesChat && queuedKeys.length === 0) {
        // Force next lightweight chat poll to fetch fresh server updated_at & concurrent messages
        lastChatVersion = "";
        lastChatSignature = computeChatSignature(
          memoryDb.groups || [],
          memoryDb.messages || []
        );
      }
      if (touchesNotices && queuedKeys.length === 0) {
        lastNoticesVersion = "";
        lastNoticesSignature = computeNoticesSignature(memoryDb.notices || []);
      }
      if (touchesReminders && queuedKeys.length === 0) {
        lastRemindersVersion = "";
        lastRemindersSignature = computeRemindersSignature(memoryDb.reminders || []);
      }
    }
    memoryMeta = { ...memoryMeta, syncing: false, configured: true, error: "" };
    notifyListeners();
  } catch (err) {
    memoryMeta = {
      ...memoryMeta,
      syncing: false,
      error: err?.message || "Network error while saving to database.",
    };
    notifyListeners();
  } finally {
    flushInFlight = false;
    if (Object.keys(pendingPatch).length > 0) {
      if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
      }
      flushPatchToServer();
    }
  }
};

export const flushAdminPatchNow = () => {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  return flushPatchToServer();
};

const queueKeysForSync = (prevState, nextState) => {
  const allKeys = new Set([...Object.keys(prevState), ...Object.keys(nextState)]);
  let changed = false;
  allKeys.forEach((k) => {
    if (prevState[k] !== nextState[k]) {
      pendingPatch[k] = nextState[k];
      changed = true;
    }
  });
  if (changed) {
    mutationVersion += 1;
  }
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    flushPatchToServer();
  }, 180);
};

export const writeAdminDB = (nextState) => {
  const prev = memoryDb;
  memoryDb = nextState;
  notifyListeners();
  queueKeysForSync(prev, nextState);
};

export const updateAdminDB = (updater, logEntry = null) => {
  const prev = memoryDb;
  const base = typeof updater === "function" ? updater(prev) : { ...prev, ...updater };
  const next = { ...base };
  if (logEntry) {
    const newLog = {
      id: uid("act"),
      actor: logEntry.actor || memorySession?.name || "Admin",
      type: logEntry.type || "Update",
      message: logEntry.message,
      createdAt: new Date().toISOString(),
    };
    next.activity = [newLog, ...(next.activity || [])].slice(0, 120);
  }
  memoryDb = next;
  notifyListeners();
  queueKeysForSync(prev, next);
  return next;
};

// Load authenticated session & live database state from Supabase
export const hydrateAdminSession = async () => {
  const startVer = mutationVersion;
  try {
    const res = await fetch("/api/admin/state", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 503 || data.configured === false) {
      memorySession = null;
      memoryDb = EMPTY_ADMIN_STATE;
      memoryMeta = {
        loaded: true,
        configured: false,
        syncing: false,
        error: data.error || "Supabase is not configured.",
      };
      notifyListeners();
      return { ok: false, configured: false, session: null };
    }
    if (!res.ok || !data.session) {
      if (data.revoked) {
        applyRevokedState(data);
        return { ok: false, configured: true, revoked: true, session: null };
      }
      memorySession = null;
      memoryDb = EMPTY_ADMIN_STATE;
      memoryMeta = { loaded: true, configured: true, syncing: false, error: "", revoked: null };
      notifyListeners();
      return { ok: false, configured: true, session: null };
    }
    if (startVer === mutationVersion && Object.keys(pendingPatch).length === 0) {
      memoryDb = data.state || EMPTY_ADMIN_STATE;
      lastChatVersion = "";
      lastChatSignature = computeChatSignature(
        memoryDb.groups || [],
        memoryDb.messages || []
      );
      lastNoticesVersion = "";
      lastNoticesSignature = computeNoticesSignature(memoryDb.notices || []);
      lastRemindersVersion = "";
      lastRemindersSignature = computeRemindersSignature(memoryDb.reminders || []);
    }
    memorySession = data.session;
    memoryMeta = { loaded: true, configured: true, syncing: false, error: "", revoked: null };
    notifyListeners();
    return { ok: true, configured: true, session: data.session };
  } catch (err) {
    memoryMeta = {
      loaded: true,
      configured: true,
      syncing: false,
      error: err?.message || "Failed to connect to database.",
    };
    notifyListeners();
    return { ok: false, configured: true, session: null };
  }
};

export const refreshAdminState = async () => {
  // Don't pile up overlapping full DB reads or overwrite unsaved local edits
  if (
    fullRefreshInFlight ||
    flushInFlight ||
    Object.keys(pendingPatch).length > 0 ||
    memoryMeta.syncing
  ) {
    return;
  }
  fullRefreshInFlight = true;
  const startVer = mutationVersion;
  try {
    const res = await fetch("/api/admin/state", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({}));
    if (data?.revoked) {
      applyRevokedState(data);
      return;
    }
    if (!res.ok) return;
    // Discard stale GET response if a local mutation or save happened while in flight
    if (
      startVer !== mutationVersion ||
      flushInFlight ||
      Object.keys(pendingPatch).length > 0 ||
      memoryMeta.syncing
    ) {
      return;
    }
    if (data.ok && data.state) {
      memoryDb = data.state;
      memorySession = data.session || memorySession;
      lastChatSignature = computeChatSignature(
        memoryDb.groups || [],
        memoryDb.messages || []
      );
      lastNoticesSignature = computeNoticesSignature(memoryDb.notices || []);
      lastRemindersSignature = computeRemindersSignature(memoryDb.reminders || []);
      notifyListeners();
    }
  } catch {
    // Ignore transient polling failures
  } finally {
    fullRefreshInFlight = false;
  }
};

// Ultra-lightweight chat-only sync (checks 2 timestamps first; only downloads groups/messages on change)
export const syncChatOnly = async () => {
  if (
    chatSyncInFlight ||
    flushInFlight ||
    !memorySession ||
    pendingPatch.groups !== undefined ||
    pendingPatch.messages !== undefined ||
    memoryMeta.syncing
  ) {
    return false;
  }
  chatSyncInFlight = true;
  const startVer = mutationVersion;
  try {
    const qs = lastChatVersion
      ? `?since=${encodeURIComponent(lastChatVersion)}`
      : "";
    const res = await fetch(`/api/chat/sync${qs}`, {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
    });
    if (!res.ok) return false;
    const data = await res.json().catch(() => ({}));
    if (!data?.ok) return false;

    // Discard stale response if local edits happened while request was in flight
    if (
      startVer !== mutationVersion ||
      flushInFlight ||
      pendingPatch.groups !== undefined ||
      pendingPatch.messages !== undefined ||
      memoryMeta.syncing
    ) {
      return false;
    }

    if (typeof data.version === "string" && data.version) {
      lastChatVersion = data.version;
    }
    if (data.unchanged) return false;

    const nextGroups = Array.isArray(data.groups) ? data.groups : [];
    const nextMessages = Array.isArray(data.messages) ? data.messages : [];
    const nextSig = computeChatSignature(nextGroups, nextMessages);
    if (nextSig === lastChatSignature) return false;

    lastChatSignature = nextSig;
    memoryDb = {
      ...memoryDb,
      groups: nextGroups,
      messages: nextMessages,
    };
    notifyListeners();
    return true;
  } catch {
    return false;
  } finally {
    chatSyncInFlight = false;
  }
};

// Ultra-lightweight notices sync (checks 1 timestamp first; only fetches notices on change)
export const syncNoticesOnly = async () => {
  if (
    noticesSyncInFlight ||
    flushInFlight ||
    !memorySession ||
    pendingPatch.notices !== undefined ||
    memoryMeta.syncing
  ) {
    return false;
  }
  noticesSyncInFlight = true;
  const startVer = mutationVersion;
  try {
    const qs = lastNoticesVersion
      ? `?since=${encodeURIComponent(lastNoticesVersion)}`
      : "";
    const res = await fetch(`/api/notices/sync${qs}`, {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
    });
    if (!res.ok) return false;
    const data = await res.json().catch(() => ({}));
    if (!data?.ok) return false;

    if (
      startVer !== mutationVersion ||
      flushInFlight ||
      pendingPatch.notices !== undefined ||
      memoryMeta.syncing
    ) {
      return false;
    }

    if (typeof data.version === "string" && data.version) {
      lastNoticesVersion = data.version;
    }
    if (data.unchanged) return false;

    const nextNotices = Array.isArray(data.notices) ? data.notices : [];
    const nextSig = computeNoticesSignature(nextNotices);
    if (nextSig === lastNoticesSignature) return false;

    lastNoticesSignature = nextSig;
    memoryDb = {
      ...memoryDb,
      notices: nextNotices,
    };
    notifyListeners();
    return true;
  } catch {
    return false;
  } finally {
    noticesSyncInFlight = false;
  }
};

// Safely mark notices as read for the current user (works even for view-only users)
export const markNoticesReadOnServer = async (noticeIds = [], { all = false } = {}) => {
  const userId = memorySession?.id;
  if (!userId) return;
  const idSet = new Set((noticeIds || []).filter(Boolean));
  if (!all && idSet.size === 0) return;

  // Optimistic local update (does NOT touch pendingPatch so view-only RBAC is respected)
  const nextNotices = (memoryDb.notices || []).map((n) => {
    if (!n || !n.id) return n;
    if (!all && !idSet.has(n.id)) return n;
    const readBy = Array.isArray(n.readByIds) ? n.readByIds : [];
    if (readBy.includes(userId)) return n;
    return { ...n, readByIds: Array.from(new Set([...readBy, userId])) };
  });
  mutationVersion += 1;
  memoryDb = { ...memoryDb, notices: nextNotices };
  lastNoticesSignature = computeNoticesSignature(nextNotices);
  notifyListeners();

  try {
    const res = await fetch("/api/notices/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ noticeIds: Array.from(idSet), all }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.ok && Array.isArray(data.notices)) {
      lastNoticesVersion = "";
      lastNoticesSignature = computeNoticesSignature(data.notices);
      memoryDb = { ...memoryDb, notices: data.notices };
      notifyListeners();
    }
  } catch {
    // Ignore transient network errors; next sync will reconcile
  }
};

// Ultra-lightweight reminders sync (checks 1 timestamp first; only fetches reminders on change)
export const syncRemindersOnly = async () => {
  if (
    remindersSyncInFlight ||
    flushInFlight ||
    !memorySession ||
    pendingPatch.reminders !== undefined ||
    memoryMeta.syncing
  ) {
    return false;
  }
  remindersSyncInFlight = true;
  const startVer = mutationVersion;
  try {
    const qs = lastRemindersVersion
      ? `?since=${encodeURIComponent(lastRemindersVersion)}`
      : "";
    const res = await fetch(`/api/reminders/sync${qs}`, {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
    });
    if (!res.ok) return false;
    const data = await res.json().catch(() => ({}));
    if (!data?.ok) return false;

    if (
      startVer !== mutationVersion ||
      flushInFlight ||
      pendingPatch.reminders !== undefined ||
      memoryMeta.syncing
    ) {
      return false;
    }

    if (typeof data.version === "string" && data.version) {
      lastRemindersVersion = data.version;
    }
    if (data.unchanged) return false;

    const nextReminders = Array.isArray(data.reminders) ? data.reminders : [];
    const nextSig = computeRemindersSignature(nextReminders);
    if (nextSig === lastRemindersSignature) return false;

    lastRemindersSignature = nextSig;
    memoryDb = {
      ...memoryDb,
      reminders: nextReminders,
    };
    notifyListeners();
    return true;
  } catch {
    return false;
  } finally {
    remindersSyncInFlight = false;
  }
};

// Toggle reminder Done/Undone safely on server (handles per-user completion for "All" reminders)
export const toggleReminderDoneOnServer = async (reminderId, done) => {
  const userId = memorySession?.id;
  if (!userId || !reminderId) return;

  const nextReminders = (memoryDb.reminders || []).map((r) => {
    if (!r || r.id !== reminderId) return r;
    const idLower = String(r.assignedToId || "").toLowerCase();
    const labelLower = String(r.assignedTo || "").toLowerCase();
    const isGroup =
      idLower === "all" ||
      idLower === "all_employees" ||
      idLower === "all_interns" ||
      labelLower === "all" ||
      labelLower === "all employees" ||
      labelLower === "all interns";
    if (isGroup) {
      const doneBy = Array.isArray(r.doneByIds) ? r.doneByIds : [];
      return {
        ...r,
        doneByIds: done
          ? Array.from(new Set([...doneBy, userId]))
          : doneBy.filter((id) => id !== userId),
      };
    }
    return { ...r, done: Boolean(done) };
  });

  mutationVersion += 1;
  memoryDb = { ...memoryDb, reminders: nextReminders };
  lastRemindersSignature = computeRemindersSignature(nextReminders);
  notifyListeners();

  try {
    const res = await fetch("/api/reminders/done", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ id: reminderId, done: Boolean(done) }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.ok && Array.isArray(data.reminders)) {
      lastRemindersVersion = "";
      lastRemindersSignature = computeRemindersSignature(data.reminders);
      memoryDb = { ...memoryDb, reminders: data.reminders };
      notifyListeners();
    }
  } catch {
    // Next sync will reconcile
  }
};

export const writeSession = (session) => {
  memorySession = session;
  notifyListeners();
};

export const logoutUser = async () => {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  await flushPatchToServer();
  try {
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "same-origin",
    });
  } catch {
    // Ignore network errors on logout
  }
  pendingPatch = {};
  lastChatVersion = "";
  lastChatSignature = "";
  lastNoticesVersion = "";
  lastNoticesSignature = "";
  lastRemindersVersion = "";
  lastRemindersSignature = "";
  mutationVersion += 1;
  if (memorySession?.id) {
    releaseTabLock(memorySession.id);
  }
  memorySession = null;
  memoryDb = EMPTY_ADMIN_STATE;
  notifyListeners();
};

// Server-side authentication backed by Supabase + signed HttpOnly cookie + single-tab guard
export const authenticateUser = async (
  identifier,
  password,
  allowedTypes = ["admin", "employee", "intern"]
) => {
  try {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ identifier, password, allowedTypes }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        configured: data.configured !== false,
        error: data.error || "Login failed. Please check your credentials.",
      };
    }

    // Single-tab boundary: block login if this account is already open in another tab
    const lockCheck = await claimTabLock(data.session?.id);
    if (!lockCheck.ok) {
      return {
        ok: false,
        configured: true,
        duplicateTab: true,
        error: lockCheck.error,
      };
    }

    memorySession = data.session;
    await hydrateAdminSession();
    return { ok: true, configured: true, session: data.session };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      error: err?.message || "Could not connect to server.",
    };
  }
};

// Public contact form bridge -> saves straight to Supabase Postgres
export const savePublicLead = async ({
  name,
  email,
  phone,
  service,
  message,
  source = "Website Form",
}) => {
  if (typeof window === "undefined") {
    return { ok: false, error: "Client environment required." };
  }
  try {
    const res = await fetch("/api/public/lead", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, phone, service, message, source }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        error: data.error || "Could not submit your inquiry. Please try again.",
      };
    }
    return { ok: true, lead: data.lead };
  } catch (err) {
    return {
      ok: false,
      error: err?.message || "Network error. Please try again.",
    };
  }
};

// Fetch published admin blogs from Supabase for /blog and /blog/[slug]
export const usePublicBlogsState = () => {
  const [state, setState] = useState({ blogs: [], loaded: false });
  useEffect(() => {
    let active = true;
    fetch("/api/public/blogs", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (active) {
          setState({
            blogs: d?.ok && Array.isArray(d.blogs) ? d.blogs : [],
            loaded: true,
          });
        }
      })
      .catch(() => {
        if (active) setState((prev) => ({ ...prev, loaded: true }));
      });
    return () => {
      active = false;
    };
  }, []);
  return state;
};

export const usePublicBlogs = () => usePublicBlogsState().blogs;

export const canAccess = (session, moduleId) => {
  if (!session) return false;
  if (session.userType === "admin") return true;
  return Array.isArray(session.permissions) && session.permissions.includes(moduleId);
};

// Reactive hooks
export const useAdminDB = () =>
  useSyncExternalStore(subscribe, readAdminDB, () => EMPTY_ADMIN_STATE);

export const useAdminSession = () =>
  useSyncExternalStore(subscribe, readSession, () => null);

export const useAdminMeta = () =>
  useSyncExternalStore(
    subscribe,
    () => memoryMeta,
    () => ({ loaded: false, configured: true, syncing: false, error: "" })
  );

// UI-only theme preference (Light / Dark mode)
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
