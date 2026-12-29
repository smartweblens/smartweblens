// Shared group-chat helpers used by both server API routes and client UI.

export const ALLOWED_DOC_EXTENSIONS = [
  "pdf",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "ppt",
  "pptx",
  "csv",
  "txt",
];

export const ALLOWED_IMAGE_MIMES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
];

export const ALLOWED_FILE_MIMES = [
  ...ALLOWED_IMAGE_MIMES,
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "text/csv",
  "text/plain",
];

export const MAX_CHAT_FILE_BYTES = 3 * 1024 * 1024; // 3 MB

export const getDirectoryPeople = (state = {}) => {
  const adminName = state.settings?.adminName || "Super Admin";
  const list = [
    {
      id: "super_admin",
      name: adminName,
      role: "Super Admin",
      userType: "admin",
      photo: "",
    },
  ];
  for (const e of state.employees || []) {
    if (!e?.id) continue;
    list.push({
      id: e.id,
      name: e.name || "Employee",
      role: e.designation || "Employee",
      userType: "employee",
      status: e.status || "Active",
      photo: e.photo || "",
    });
  }
  for (const i of state.interns || []) {
    if (!i?.id) continue;
    list.push({
      id: i.id,
      name: i.name || "Intern",
      role: i.track ? `Intern · ${i.track}` : "Intern",
      userType: "intern",
      status: i.status || "Active",
      photo: i.photo || "",
    });
  }
  return list;
};

export const resolveUserIdByName = (rawName = "", state = {}) => {
  const target = String(rawName || "").trim().toLowerCase();
  if (!target) return null;
  const adminName = String(state.settings?.adminName || "Super Admin").trim().toLowerCase();
  if (target === "super admin" || target === adminName || target === "admin") {
    return "super_admin";
  }
  const emp = (state.employees || []).find(
    (e) => String(e.name || "").trim().toLowerCase() === target
  );
  if (emp) return emp.id;
  const intern = (state.interns || []).find(
    (i) => String(i.name || "").trim().toLowerCase() === target
  );
  if (intern) return intern.id;
  return null;
};

export const getMemberNamesFromIds = (memberIds = [], state = {}) => {
  const dir = new Map(getDirectoryPeople(state).map((p) => [p.id, p.name]));
  return Array.from(new Set(memberIds.filter(Boolean)))
    .map((id) => dir.get(id))
    .filter(Boolean);
};

export const normalizeGroup = (group = {}, state = {}) => {
  const hasExplicitMemberIds = Array.isArray(group.memberIds) && group.memberIds.length > 0;
  let memberIds = [];

  if (hasExplicitMemberIds) {
    memberIds = Array.from(new Set(group.memberIds.filter(Boolean)));
  } else if (Array.isArray(group.members) && group.members.length > 0) {
    memberIds = Array.from(
      new Set(
        group.members
          .map((m) => resolveUserIdByName(m, state))
          .filter(Boolean)
      )
    );
  }

  // Fallback for legacy General Team group if somehow empty
  if (memberIds.length === 0 && group.id === "grp_general") {
    memberIds = getDirectoryPeople(state).map((p) => p.id);
  }

  // Determine creator (defaults to super_admin for legacy groups)
  let createdBy = group.createdBy || null;
  if (!createdBy && group.createdByName) {
    createdBy = resolveUserIdByName(group.createdByName, state);
  }
  if (!createdBy) {
    createdBy = memberIds.includes("super_admin")
      ? "super_admin"
      : memberIds[0] || "super_admin";
  }

  // Determine group admins (creator is always included while still in group)
  let adminIds = Array.isArray(group.adminIds)
    ? Array.from(new Set(group.adminIds.filter(Boolean)))
    : [];
  if (adminIds.length === 0 && memberIds.includes(createdBy)) {
    adminIds = [createdBy];
  } else if (memberIds.includes(createdBy) && !adminIds.includes(createdBy)) {
    adminIds = [createdBy, ...adminIds];
  }
  // Every admin must be a member
  adminIds = adminIds.filter((id) => memberIds.includes(id));

  const dir = new Map(getDirectoryPeople(state).map((p) => [p.id, p.name]));
  const members = hasExplicitMemberIds
    ? memberIds.map((id) => dir.get(id)).filter(Boolean)
    : Array.isArray(group.members) && group.members.length > 0
    ? group.members
    : memberIds.map((id) => dir.get(id)).filter(Boolean);

  return {
    ...group,
    type: group.type === "dm" ? "dm" : "group",
    createdBy,
    createdByName: group.createdByName || dir.get(createdBy) || "Super Admin",
    memberIds,
    adminIds,
    members,
    avatar: group.avatar || "",
    onlyAdminsCanMessage: Boolean(group.onlyAdminsCanMessage),
  };
};

export const isDmGroup = (group) => group?.type === "dm" || String(group?.id || "").startsWith("dm_");

export const isHrOrAdminUser = (session, state = {}) => {
  if (!session) return false;
  if (session.userType === "admin") return true;
  if (session.userType !== "employee") return false;
  const emp = (state.employees || []).find((e) => e.id === session.id);
  const roleStr = `${emp?.designation || ""} ${emp?.department || ""} ${session.role || ""}`.toLowerCase();
  return /\bhr\b|human\s*resource/.test(roleStr);
};

export const makeDmGroupId = (idA, idB) => {
  const pair = [String(idA || ""), String(idB || "")].sort();
  return `dm_${pair[0]}__${pair[1]}`;
};

export const getDmOtherPerson = (group, currentUserId, state = {}) => {
  const norm = normalizeGroup(group, state);
  const otherId = norm.memberIds.find((id) => id !== currentUserId) || norm.memberIds[0];
  const people = getDirectoryPeople(state);
  return (
    people.find((p) => p.id === otherId) || {
      id: otherId || "member",
      name: group?.name || "Team Member",
      role: "Member",
      photo: "",
    }
  );
};

export const isGroupMember = (group, userId, state = {}) => {
  if (!group || !userId) return false;
  const norm = normalizeGroup(group, state);
  return norm.memberIds.includes(userId);
};

export const isGroupCreator = (group, userId, state = {}) => {
  if (!group || !userId) return false;
  const norm = normalizeGroup(group, state);
  return norm.createdBy === userId;
};

export const isGroupAdmin = (group, userId, state = {}) => {
  if (!group || !userId) return false;
  const norm = normalizeGroup(group, state);
  return norm.memberIds.includes(userId) && (norm.createdBy === userId || norm.adminIds.includes(userId));
};

export const canSendInGroup = (group, userId, state = {}) => {
  if (!group || !userId) return false;
  const norm = normalizeGroup(group, state);
  if (!norm.memberIds.includes(userId)) return false;
  if (norm.onlyAdminsCanMessage) {
    return norm.createdBy === userId || norm.adminIds.includes(userId);
  }
  return true;
};

export const formatFileSize = (bytes = 0) => {
  const n = Number(bytes || 0);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
};

export const getFileExtension = (name = "") => {
  const parts = String(name || "").toLowerCase().split(".");
  return parts.length > 1 ? parts.pop() : "";
};

export const getFileBadge = (name = "", mime = "") => {
  const ext = getFileExtension(name);
  if (ext === "pdf" || mime === "application/pdf") return { label: "PDF", color: "#dc2626", bg: "#fef2f2" };
  if (ext === "doc" || ext === "docx") return { label: "WORD", color: "#2563eb", bg: "#eff6ff" };
  if (ext === "xls" || ext === "xlsx" || ext === "csv") return { label: ext.toUpperCase(), color: "#059669", bg: "#ecfdf5" };
  if (ext === "ppt" || ext === "pptx") return { label: "PPT", color: "#ea580c", bg: "#fff7ed" };
  if (ext === "txt") return { label: "TXT", color: "#475569", bg: "#f1f5f9" };
  return { label: "FILE", color: "#075b62", bg: "#e6f7f5" };
};
