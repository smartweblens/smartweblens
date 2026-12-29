import crypto from "crypto";
import { cookies } from "next/headers";
import {
  DEFAULT_ADMIN_STATE,
  formatPersonCode,
  normalizeDocRef,
} from "@/lib/admin-defaults";
import { isGroupMember, isHrOrAdminUser, normalizeGroup } from "@/lib/chat-utils";
import { isNoticeVisibleToUser } from "@/lib/notice-utils";
import { isReminderVisibleToUser } from "@/lib/reminder-utils";

export const SESSION_COOKIE_NAME = "swl_session";

const STORE_KEYS = [
  "settings",
  "employees",
  "interns",
  "blogs",
  "blogTemplates",
  "leads",
  "groups",
  "messages",
  "notices",
  "reminders",
  "attendance",
  "salaryRecords",
  "tasks",
  "clients",
  "onboardingLinks",
  "invoices",
  "quotations",
  "documents",
  "trash",
  "activity",
];

const getSupabaseConfig = () => {
  const url = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  return { url, serviceKey, configured: Boolean(url && serviceKey) };
};

export const isSupabaseConfigured = () => getSupabaseConfig().configured;

const getSessionSecret = () => {
  const { serviceKey } = getSupabaseConfig();
  return (
    process.env.SESSION_SECRET ||
    (serviceKey
      ? crypto.createHash("sha256").update(`swl-session:${serviceKey}`).digest("hex")
      : "dev-only-swl-fallback-secret")
  );
};

// ── Password Hashing (Node built-in scrypt) ──
export const hashPassword = (plain) => {
  if (!plain) return "";
  if (String(plain).startsWith("scrypt:")) return String(plain);
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(String(plain), salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
};

export const verifyPassword = (plain, stored) => {
  if (!plain || !stored) return false;
  const s = String(stored);
  if (s.startsWith("scrypt:")) {
    const [, salt, hash] = s.split(":");
    if (!salt || !hash) return false;
    const derived = crypto.scryptSync(String(plain), salt, 64);
    const expected = Buffer.from(hash, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  }
  // Constant-time compare for legacy plaintext values
  const a = Buffer.from(String(plain));
  const b = Buffer.from(s);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
};

// ── Signed HttpOnly Session Cookie ──
export const signSessionToken = (payload) => {
  const data = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(data)
    .digest("base64url");
  return `${data}.${sig}`;
};

export const verifySessionToken = (token) => {
  if (!token || !token.includes(".")) return null;
  const [data, sig] = token.split(".");
  if (!data || !sig) return null;
  const expected = crypto
    .createHmac("sha256", getSessionSecret())
    .update(data)
    .digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
    if (parsed.exp && Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
};

export const getServerSession = async () => {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(raw);
};

export const setServerSessionCookie = async (sessionPayload) => {
  const cookieStore = await cookies();
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 7; // 7 days
  const token = signSessionToken({ ...sessionPayload, exp });
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
};

export const clearServerSessionCookie = async () => {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
};

// ── Supabase PostgREST Helpers ──
const supabaseHeaders = () => {
  const { serviceKey } = getSupabaseConfig();
  const headers = {
    "Content-Type": "application/json",
    apikey: serviceKey,
  };
  // Legacy JWT service_role keys use Authorization: Bearer; new sb_secret_ keys only need apikey
  if (serviceKey && serviceKey.startsWith("eyJ")) {
    headers.Authorization = `Bearer ${serviceKey}`;
  }
  return headers;
};

const isPublishableKey = (key) => {
  if (!key) return false;
  if (key.startsWith("sb_publishable_")) return true;
  if (key.startsWith("eyJ")) {
    try {
      const payload = JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString("utf8"));
      return payload?.role === "anon";
    } catch {
      return false;
    }
  }
  return false;
};

const normalizeState = (rawMap) => {
  const merged = {
    ...DEFAULT_ADMIN_STATE,
    ...rawMap,
    settings: { ...DEFAULT_ADMIN_STATE.settings, ...(rawMap.settings || {}) },
  };
  merged.employees = (merged.employees || []).map((e, idx) => {
    if (e.empCode && /^SWL-EMP-/i.test(e.empCode)) {
      const num = e.empCode.replace(/[^0-9]/g, "") || String(idx + 1);
      return { ...e, empCode: formatPersonCode("employee", e.joinDate, Number(num)) };
    }
    return e;
  });
  merged.interns = (merged.interns || []).map((i, idx) => {
    if (i.internCode && /^SWL-INT-/i.test(i.internCode)) {
      return { ...i, internCode: formatPersonCode("intern", i.startDate, 260 + idx) };
    }
    return i;
  });
  merged.documents = (merged.documents || []).map((d) => ({
    ...d,
    refId: normalizeDocRef(d.refId, d.type, d.issueDate || d.createdAt),
  }));
  return merged;
};

export const fetchSupabaseState = async () => {
  const { url, serviceKey, configured } = getSupabaseConfig();
  if (!configured) {
    throw new Error("SUPABASE_NOT_CONFIGURED");
  }
  if (isPublishableKey(serviceKey)) {
    throw new Error(
      "Wrong key in SUPABASE_SERVICE_ROLE_KEY: you used an anon/publishable key. Replace it with the service_role / sb_secret_... secret key from Supabase Settings -> API Keys."
    );
  }

  const res = await fetch(`${url}/rest/v1/swl_store?select=key,value&key=not.like.chat_file_*&key=neq.admin_pwd_otp`, {
    method: "GET",
    headers: supabaseHeaders(),
    cache: "no-store",
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Supabase read failed (${res.status}): ${errText}`);
  }

  const rows = await res.json();
  if (!Array.isArray(rows) || rows.length === 0) {
    // Auto-seed Supabase with default workspace data (passwords hashed)
    const seeded = prepareStatePasswordsForSave(DEFAULT_ADMIN_STATE, DEFAULT_ADMIN_STATE);
    await saveSupabaseState(seeded);
    return seeded;
  }

  const map = {};
  for (const row of rows) {
    if (row && row.key) {
      map[row.key] = row.value;
    }
  }
  return normalizeState(map);
};

export const fetchChatSyncFromSupabase = async (session, sinceVersion = "") => {
  const { url, serviceKey, configured } = getSupabaseConfig();
  if (!configured) {
    throw new Error("SUPABASE_NOT_CONFIGURED");
  }
  if (isPublishableKey(serviceKey)) {
    throw new Error(
      "Wrong key in SUPABASE_SERVICE_ROLE_KEY: you used an anon/publishable key. Replace it with the service_role / sb_secret_... secret key from Supabase Settings -> API Keys."
    );
  }

  // Step 1: Ultra-lightweight metadata check (only 2 timestamps, ~200 bytes)
  const metaRes = await fetch(
    `${url}/rest/v1/swl_store?select=key,updated_at&key=in.(groups,messages)`,
    {
      method: "GET",
      headers: supabaseHeaders(),
      cache: "no-store",
    }
  );
  if (!metaRes.ok) {
    const errText = await metaRes.text();
    throw new Error(`Supabase chat check failed (${metaRes.status}): ${errText}`);
  }
  const metaRows = await metaRes.json();
  const version = (Array.isArray(metaRows) ? metaRows : [])
    .map((r) => `${r.key}:${r.updated_at || ""}`)
    .sort()
    .join("|");

  if (sinceVersion && version && sinceVersion === version) {
    return { unchanged: true, version };
  }

  // Step 2: Fetch ONLY groups & messages rows (skips photos, docs, invoices, blogs, etc.)
  const dataRes = await fetch(
    `${url}/rest/v1/swl_store?select=key,value&key=in.(groups,messages)`,
    {
      method: "GET",
      headers: supabaseHeaders(),
      cache: "no-store",
    }
  );
  if (!dataRes.ok) {
    const errText = await dataRes.text();
    throw new Error(`Supabase chat read failed (${dataRes.status}): ${errText}`);
  }
  const dataRows = await dataRes.json();
  const map = {};
  for (const row of Array.isArray(dataRows) ? dataRows : []) {
    if (row && row.key) map[row.key] = row.value;
  }

  const rawGroups = Array.isArray(map.groups) ? map.groups : [];
  const rawMessages = Array.isArray(map.messages) ? map.messages : [];

  // Step 3: Only fetch directory rows if a legacy group lacks explicit memberIds
  const needsDirectory = rawGroups.some(
    (g) =>
      !g ||
      !Array.isArray(g.memberIds) ||
      g.memberIds.length === 0 ||
      g.id === "grp_general"
  );
  let lookupState = { settings: {}, employees: [], interns: [] };
  if (needsDirectory) {
    const dirRes = await fetch(
      `${url}/rest/v1/swl_store?select=key,value&key=in.(settings,employees,interns)`,
      {
        method: "GET",
        headers: supabaseHeaders(),
        cache: "no-store",
      }
    );
    if (dirRes.ok) {
      const dirRows = await dirRes.json();
      for (const row of Array.isArray(dirRows) ? dirRows : []) {
        if (row && row.key) lookupState[row.key] = row.value;
      }
    }
  }

  const visibleGroups = rawGroups
    .filter((g) => g && g.id && isGroupMember(g, session?.id, lookupState))
    .map((g) => {
      const norm = normalizeGroup(g, lookupState);
      return {
        ...norm,
        members:
          Array.isArray(g.members) && g.members.length > 0 && !needsDirectory
            ? g.members
            : norm.members,
      };
    });

  const visibleGroupIds = new Set(visibleGroups.map((g) => g.id));
  const visibleMessages = rawMessages.filter((m) => m && visibleGroupIds.has(m.groupId));

  return {
    unchanged: false,
    version,
    groups: visibleGroups,
    messages: visibleMessages,
  };
};

export const fetchNoticesSyncFromSupabase = async (session, sinceVersion = "") => {
  const { url, serviceKey, configured } = getSupabaseConfig();
  if (!configured) {
    throw new Error("SUPABASE_NOT_CONFIGURED");
  }
  if (isPublishableKey(serviceKey)) {
    throw new Error(
      "Wrong key in SUPABASE_SERVICE_ROLE_KEY: you used an anon/publishable key. Replace it with the service_role / sb_secret_... secret key from Supabase Settings -> API Keys."
    );
  }

  // Step 1: Ultra-lightweight metadata check (single timestamp, ~100 bytes)
  const metaRes = await fetch(
    `${url}/rest/v1/swl_store?select=key,updated_at&key=eq.notices&limit=1`,
    {
      method: "GET",
      headers: supabaseHeaders(),
      cache: "no-store",
    }
  );
  if (!metaRes.ok) {
    const errText = await metaRes.text();
    throw new Error(`Supabase notice check failed (${metaRes.status}): ${errText}`);
  }
  const metaRows = await metaRes.json();
  const version =
    Array.isArray(metaRows) && metaRows[0]
      ? `notices:${metaRows[0].updated_at || ""}`
      : "notices:empty";

  if (sinceVersion && version && sinceVersion === version) {
    return { unchanged: true, version };
  }

  // Step 2: Fetch ONLY the notices row
  const dataRes = await fetch(
    `${url}/rest/v1/swl_store?select=value&key=eq.notices&limit=1`,
    {
      method: "GET",
      headers: supabaseHeaders(),
      cache: "no-store",
    }
  );
  if (!dataRes.ok) {
    const errText = await dataRes.text();
    throw new Error(`Supabase notice read failed (${dataRes.status}): ${errText}`);
  }
  const dataRows = await dataRes.json();
  const rawNotices =
    Array.isArray(dataRows) && Array.isArray(dataRows[0]?.value)
      ? dataRows[0].value
      : [];

  const visibleNotices = rawNotices.filter((n) => isNoticeVisibleToUser(n, session));
  return {
    unchanged: false,
    version,
    notices: visibleNotices,
  };
};

export const fetchRemindersSyncFromSupabase = async (session, sinceVersion = "") => {
  const { url, serviceKey, configured } = getSupabaseConfig();
  if (!configured) {
    throw new Error("SUPABASE_NOT_CONFIGURED");
  }
  if (isPublishableKey(serviceKey)) {
    throw new Error(
      "Wrong key in SUPABASE_SERVICE_ROLE_KEY: you used an anon/publishable key. Replace it with the service_role / sb_secret_... secret key from Supabase Settings -> API Keys."
    );
  }

  // Step 1: Ultra-lightweight metadata check (single timestamp, ~100 bytes)
  const metaRes = await fetch(
    `${url}/rest/v1/swl_store?select=key,updated_at&key=eq.reminders&limit=1`,
    {
      method: "GET",
      headers: supabaseHeaders(),
      cache: "no-store",
    }
  );
  if (!metaRes.ok) {
    const errText = await metaRes.text();
    throw new Error(`Supabase reminder check failed (${metaRes.status}): ${errText}`);
  }
  const metaRows = await metaRes.json();
  const version =
    Array.isArray(metaRows) && metaRows[0]
      ? `reminders:${metaRows[0].updated_at || ""}`
      : "reminders:empty";

  if (sinceVersion && version && sinceVersion === version) {
    return { unchanged: true, version };
  }

  // Step 2: Fetch ONLY the reminders row
  const dataRes = await fetch(
    `${url}/rest/v1/swl_store?select=value&key=eq.reminders&limit=1`,
    {
      method: "GET",
      headers: supabaseHeaders(),
      cache: "no-store",
    }
  );
  if (!dataRes.ok) {
    const errText = await dataRes.text();
    throw new Error(`Supabase reminder read failed (${dataRes.status}): ${errText}`);
  }
  const dataRows = await dataRes.json();
  const rawReminders =
    Array.isArray(dataRows) && Array.isArray(dataRows[0]?.value)
      ? dataRows[0].value
      : [];

  const visibleReminders = rawReminders.filter((r) =>
    isReminderVisibleToUser(r, session)
  );
  return {
    unchanged: false,
    version,
    reminders: visibleReminders,
  };
};

export const saveSupabaseState = async (state, keysToWrite = STORE_KEYS) => {
  const { url, configured } = getSupabaseConfig();
  if (!configured) {
    throw new Error("SUPABASE_NOT_CONFIGURED");
  }

  const rows = keysToWrite
    .filter((k) => STORE_KEYS.includes(k) && state[k] !== undefined)
    .map((key) => ({
      key,
      value: state[key],
      updated_at: new Date().toISOString(),
    }));

  if (rows.length === 0) return;

  const res = await fetch(`${url}/rest/v1/swl_store?on_conflict=key`, {
    method: "POST",
    headers: {
      ...supabaseHeaders(),
      Prefer: "resolution=merge-duplicates,return=minimal",
    },
    body: JSON.stringify(rows),
    cache: "no-store",
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Supabase write failed (${res.status}): ${errText}`);
  }
};

// ── Chat File Attachment Storage (stored as individual chat_file_<id> rows in swl_store) ──
export const saveChatFile = async (fileId, payload) => {
  const { url, configured } = getSupabaseConfig();
  if (!configured) {
    throw new Error("SUPABASE_NOT_CONFIGURED");
  }
  const key = `chat_file_${fileId}`;
  const res = await fetch(`${url}/rest/v1/swl_store?on_conflict=key`, {
    method: "POST",
    headers: {
      ...supabaseHeaders(),
      Prefer: "resolution=merge-duplicates,return=minimal",
    },
    body: JSON.stringify([
      {
        key,
        value: payload,
        updated_at: new Date().toISOString(),
      },
    ]),
    cache: "no-store",
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to store chat attachment (${res.status}): ${errText}`);
  }
};

export const getChatFile = async (fileId) => {
  const { url, configured } = getSupabaseConfig();
  if (!configured) {
    throw new Error("SUPABASE_NOT_CONFIGURED");
  }
  const safeKey = encodeURIComponent(`chat_file_${fileId}`);
  const res = await fetch(`${url}/rest/v1/swl_store?select=value&key=eq.${safeKey}&limit=1`, {
    method: "GET",
    headers: supabaseHeaders(),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Failed to read chat attachment (${res.status})`);
  }
  const rows = await res.json();
  return Array.isArray(rows) && rows[0]?.value ? rows[0].value : null;
};

export const deleteChatFilesForGroup = async (groupId) => {
  const { url, configured } = getSupabaseConfig();
  if (!configured || !groupId) return;
  const safeGrp = encodeURIComponent(groupId);
  await fetch(
    `${url}/rest/v1/swl_store?key=like.chat_file_*&value->>groupId=eq.${safeGrp}`,
    {
      method: "DELETE",
      headers: supabaseHeaders(),
      cache: "no-store",
    }
  ).catch(() => {});
};

export const deleteChatFileById = async (fileId) => {
  const { url, configured } = getSupabaseConfig();
  if (!configured || !fileId) return;
  const safeKey = encodeURIComponent(`chat_file_${fileId}`);
  await fetch(`${url}/rest/v1/swl_store?key=eq.${safeKey}`, {
    method: "DELETE",
    headers: supabaseHeaders(),
    cache: "no-store",
  }).catch(() => {});
};

// ── Super Admin Password Change Email OTP Storage (server-only row in swl_store) ──
const ADMIN_OTP_KEY = "admin_pwd_otp";

export const saveAdminOtp = async (payload) => {
  const { url, configured } = getSupabaseConfig();
  if (!configured) throw new Error("SUPABASE_NOT_CONFIGURED");
  const res = await fetch(`${url}/rest/v1/swl_store?on_conflict=key`, {
    method: "POST",
    headers: {
      ...supabaseHeaders(),
      Prefer: "resolution=merge-duplicates,return=minimal",
    },
    body: JSON.stringify([
      {
        key: ADMIN_OTP_KEY,
        value: payload,
        updated_at: new Date().toISOString(),
      },
    ]),
    cache: "no-store",
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to store OTP (${res.status}): ${errText}`);
  }
};

export const getAdminOtp = async () => {
  const { url, configured } = getSupabaseConfig();
  if (!configured) throw new Error("SUPABASE_NOT_CONFIGURED");
  const res = await fetch(
    `${url}/rest/v1/swl_store?select=value&key=eq.${ADMIN_OTP_KEY}&limit=1`,
    {
      method: "GET",
      headers: supabaseHeaders(),
      cache: "no-store",
    }
  );
  if (!res.ok) throw new Error(`Failed to read OTP (${res.status})`);
  const rows = await res.json();
  return Array.isArray(rows) && rows[0]?.value ? rows[0].value : null;
};

export const clearAdminOtp = async () => {
  const { url, configured } = getSupabaseConfig();
  if (!configured) return;
  await fetch(`${url}/rest/v1/swl_store?key=eq.${ADMIN_OTP_KEY}`, {
    method: "DELETE",
    headers: supabaseHeaders(),
    cache: "no-store",
  }).catch(() => {});
};

// Preserve existing password hashes if client sends empty/masked password; hash any new password
export const prepareStatePasswordsForSave = (incoming, existing) => {
  const next = { ...incoming };

  const prevEmpMap = new Map((existing.employees || []).map((e) => [e.id, e]));
  if (Array.isArray(next.employees)) {
    next.employees = next.employees.map((emp) => {
      const prev = prevEmpMap.get(emp.id);
      if (!emp.password || emp.password === "••••••••") {
        return { ...emp, password: prev?.password ? prev.password : hashPassword("Swl@1234") };
      }
      return { ...emp, password: hashPassword(emp.password) };
    });
  }

  const prevIntMap = new Map((existing.interns || []).map((i) => [i.id, i]));
  if (Array.isArray(next.interns)) {
    next.interns = next.interns.map((intern) => {
      const prev = prevIntMap.get(intern.id);
      if (!intern.password || intern.password === "••••••••") {
        return { ...intern, password: prev?.password ? prev.password : hashPassword("Swl@1234") };
      }
      return { ...intern, password: hashPassword(intern.password) };
    });
  }

  if (next.settings) {
    const prevPwd = existing.settings?.adminPassword || DEFAULT_ADMIN_STATE.settings.adminPassword;
    if (!next.settings.adminPassword || next.settings.adminPassword === "••••••••") {
      next.settings = { ...next.settings, adminPassword: prevPwd };
    } else {
      next.settings = { ...next.settings, adminPassword: hashPassword(next.settings.adminPassword) };
    }
  }

  return next;
};

export const checkLiveAccountStatus = (state, session) => {
  if (!session || session.userType === "admin") {
    return { allowed: true, permissions: session?.permissions || [] };
  }
  const list = session.userType === "intern" ? state.interns || [] : state.employees || [];
  const record = list.find((p) => p.id === session.id);
  if (!record) {
    return {
      allowed: false,
      status: "Removed",
      reason: "",
      error: "Your account is no longer active. Please contact the administrator.",
    };
  }
  const status = record.status || "Active";
  const reason = String(record.statusReason || "").trim();
  if (status === "Suspended") {
    return {
      allowed: false,
      status: "Suspended",
      reason,
      error: reason
        ? `Your account has been suspended. Reason: ${reason}`
        : "Your account has been suspended. Please contact the administrator.",
    };
  }
  if (status === "Blocked") {
    return {
      allowed: false,
      status: "Blocked",
      reason,
      error: reason
        ? `Your account has been blocked. Reason: ${reason}`
        : "Your account has been blocked. Please contact the administrator.",
    };
  }
  if (status === "Blacklisted") {
    return {
      allowed: false,
      status: "Blacklisted",
      reason,
      error: reason
        ? `Your account has been blacklisted. Reason: ${reason}`
        : "Your account has been blacklisted. Please contact the administrator.",
    };
  }
  if (status === "Ex-Employee") {
    return {
      allowed: false,
      status: "Ex-Employee",
      reason,
      error: reason
        ? `This account is marked as Ex-Employee. Reason: ${reason}`
        : "This account is marked as Ex-Employee and login access has been deactivated.",
    };
  }
  if (status === "Pending Verification") {
    return {
      allowed: false,
      status: "Pending Verification",
      reason,
      error: "Your account is pending Admin approval.",
    };
  }
  if (status === "Dropped" || (session.userType === "employee" && status !== "Active")) {
    return {
      allowed: false,
      status,
      reason,
      error: reason
        ? `Your account has been deactivated. Reason: ${reason}`
        : "This account is currently inactive. Please contact the administrator.",
    };
  }
  return {
    allowed: true,
    permissions:
      Array.isArray(record.permissions) && record.permissions.length
        ? record.permissions
        : ["overview"],
    name: record.name,
    role:
      session.userType === "intern"
        ? `Intern · ${record.track}`
        : record.designation || "Employee",
  };
};

// Strip sensitive fields before sending state to the browser
export const sanitizeStateForSession = (state, session) => {
  const isAdmin = session?.userType === "admin";
  const perms = new Set(Array.isArray(session?.permissions) ? session.permissions : []);
  const isHr = isHrOrAdminUser(session, state);
  const canManageDocs = isAdmin || perms.has("documents");
  const canManageAttendance = isAdmin || (isHr && perms.has("attendance"));
  const canViewTrash = isAdmin || perms.has("trash");
  const maskedSettings = {
    ...(state.settings || {}),
    adminPassword: "",
  };
  if (!isAdmin) {
    delete maskedSettings.adminEmail;
    delete maskedSettings.adminPassword;
  }

  // Filter attendance strictly to own record unless Super Admin or HR with attendance access
  let attendance = state.attendance || {};
  if (!canManageAttendance) {
    const ownOnly = {};
    for (const [d, dayMap] of Object.entries(attendance)) {
      if (dayMap && dayMap[session.id]) {
        ownOnly[d] = { [session.id]: dayMap[session.id] };
      }
    }
    attendance = ownOnly;
  }

  // Filter generated documents strictly to own docs unless Admin or granted "documents" permission
  let documents = state.documents || [];
  if (!canManageDocs) {
    const ownRecord =
      (state.employees || []).find((e) => e.id === session?.id) ||
      (state.interns || []).find((i) => i.id === session?.id);
    const ownCode = String(ownRecord?.empCode || ownRecord?.internCode || "").toLowerCase();
    const ownEmail = String(session?.email || "").toLowerCase();
    const ownName = String(session?.name || "").toLowerCase();

    documents = documents.filter((d) => {
      if (d.recipientId && d.recipientId === session?.id) return true;
      if (ownCode && String(d.empCode || "").toLowerCase() === ownCode) return true;
      if (ownEmail && String(d.email || "").toLowerCase() === ownEmail) return true;
      if (ownName && String(d.name || "").toLowerCase() === ownName) return true;
      return false;
    });
  }

  // Strictly filter chat groups & messages so users ONLY see groups they belong to
  const normalizedGroups = (state.groups || []).map((g) => normalizeGroup(g, state));
  const visibleGroups = normalizedGroups.filter((g) => isGroupMember(g, session?.id, state));
  const visibleGroupIds = new Set(visibleGroups.map((g) => g.id));
  const visibleMessages = (state.messages || []).filter((m) => visibleGroupIds.has(m.groupId));

  // Strictly filter notices so targeted/private notices are only visible to recipients, author & Admin
  const visibleNotices = (state.notices || []).filter((n) =>
    isNoticeVisibleToUser(n, session, state)
  );

  // Strictly filter reminders so regular users only see their own or "All" reminders
  const visibleReminders = (state.reminders || []).filter((r) =>
    isReminderVisibleToUser(r, session, state)
  );

  return {
    ...state,
    settings: maskedSettings,
    employees: (state.employees || []).map((e) => ({
      ...e,
      password: "",
      hasPassword: Boolean(e.password),
    })),
    interns: (state.interns || []).map((i) => ({
      ...i,
      password: "",
      hasPassword: Boolean(i.password),
    })),
    attendance,
    documents,
    trash: canViewTrash
      ? (state.trash || []).map((t) =>
          t && (t.entity === "employees" || t.entity === "interns") && t.record
            ? { ...t, record: { ...t.record, password: "" } }
            : t
        )
      : [],
    groups: visibleGroups,
    messages: visibleMessages,
    notices: visibleNotices,
    reminders: visibleReminders,
  };
};
