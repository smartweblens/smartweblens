import { NextResponse } from "next/server";
import {
  canSendInGroup,
  getMemberNamesFromIds,
  isDmGroup,
  isGroupAdmin,
  isGroupMember,
  isHrOrAdminUser,
  makeDmGroupId,
  normalizeGroup,
} from "@/lib/chat-utils";
import { canPostNotices, isNoticeVisibleToUser } from "@/lib/notice-utils";
import {
  canAssignReminders,
  isGroupAssignee,
  isReminderVisibleToUser,
} from "@/lib/reminder-utils";
import {
  checkLiveAccountStatus,
  clearServerSessionCookie,
  deleteChatFileById,
  deleteChatFilesForGroup,
  fetchSupabaseState,
  getServerSession,
  isSupabaseConfigured,
  prepareStatePasswordsForSave,
  sanitizeStateForSession,
  saveSupabaseState,
} from "@/lib/supabase-server";

// Safely merge incoming group updates so non-members can NEVER view/edit/delete
// other groups, regular members can only leave, and nobody can remove/demote the creator.
function mergeGroupsSecurely(existingGroups, incomingGroups, session, state) {
  const userId = session.id;
  const isSuperAdmin = session.userType === "admin";
  const existingMap = new Map(
    (existingGroups || []).map((g) => {
      const norm = normalizeGroup(g, state);
      return [norm.id, norm];
    })
  );
  const incomingList = Array.isArray(incomingGroups) ? incomingGroups : [];
  const incomingMap = new Map(incomingList.filter((g) => g && g.id).map((g) => [g.id, g]));

  const nextGroups = [];
  const deletedGroupIds = [];

  // Process existing groups
  for (const [gid, prev] of existingMap.entries()) {
    const memberNow = isGroupMember(prev, userId, state);

    // Non-members cannot touch groups they don't belong to
    if (!memberNow) {
      nextGroups.push(prev);
      continue;
    }

    const inc = incomingMap.get(gid);
    const adminNow = isGroupAdmin(prev, userId, state);

    // Group removed from incoming list (delete request)
    if (!inc) {
      if (gid === "grp_general") {
        nextGroups.push(prev);
        continue;
      }
      if (adminNow || isSuperAdmin) {
        // Creator protection: if creator is someone else, delete is allowed only by creator OR if creator left
        if (prev.createdBy !== userId && prev.memberIds.includes(prev.createdBy) && !isSuperAdmin) {
          nextGroups.push(prev);
          continue;
        }
        deletedGroupIds.push(gid);
      } else {
        // Regular member cannot delete group
        nextGroups.push(prev);
      }
      continue;
    }

    const rawNextMembers = Array.isArray(inc.memberIds)
      ? Array.from(new Set(inc.memberIds.filter(Boolean)))
      : prev.memberIds;
    const isLeaving = !rawNextMembers.includes(userId);

    // Voluntary Leave Group (allowed for anyone including creator!)
    if (isLeaving && !adminNow) {
      const remaining = prev.memberIds.filter((id) => id !== userId);
      if (remaining.length === 0) {
        deletedGroupIds.push(gid);
      } else {
        nextGroups.push(
          normalizeGroup(
            {
              ...prev,
              memberIds: remaining,
              adminIds: prev.adminIds.filter((id) => id !== userId),
              members: getMemberNamesFromIds(remaining, state),
            },
            state
          )
        );
      }
      continue;
    }

    // Direct Messages (1-on-1) stay strictly locked to their 2 participants
    if (isDmGroup(prev)) {
      nextGroups.push(prev);
      continue;
    }

    // Only group admins can modify group details/members/admins/settings
    if (!adminNow) {
      nextGroups.push(prev);
      continue;
    }

    let nextMemberIds = rawNextMembers;
    let nextAdminIds = Array.isArray(inc.adminIds)
      ? Array.from(new Set(inc.adminIds.filter(Boolean)))
      : prev.adminIds;
    let nextCreatedBy = prev.createdBy;
    let nextCreatedByName = prev.createdByName;

    // Handle creator voluntarily leaving
    if (prev.createdBy === userId && isLeaving) {
      nextMemberIds = prev.memberIds.filter((id) => id !== userId);
      nextAdminIds = prev.adminIds.filter((id) => id !== userId && nextMemberIds.includes(id));
      if (nextMemberIds.length === 0) {
        deletedGroupIds.push(gid);
        continue;
      }
      // Transfer ownership to another admin, else first remaining member
      nextCreatedBy = nextAdminIds[0] || nextMemberIds[0];
      if (!nextAdminIds.includes(nextCreatedBy)) {
        nextAdminIds = [nextCreatedBy, ...nextAdminIds];
      }
      nextCreatedByName = getMemberNamesFromIds([nextCreatedBy], state)[0] || "Admin";
    } else if (prev.createdBy && prev.memberIds.includes(prev.createdBy)) {
      // STRICT RULE: Nobody can remove or demote the group creator while they haven't left!
      if (!nextMemberIds.includes(prev.createdBy)) {
        nextMemberIds = [prev.createdBy, ...nextMemberIds];
      }
      if (!nextAdminIds.includes(prev.createdBy)) {
        nextAdminIds = [prev.createdBy, ...nextAdminIds];
      }
    }

    nextAdminIds = nextAdminIds.filter((id) => nextMemberIds.includes(id));
    if (nextAdminIds.length === 0 && nextMemberIds.length > 0) {
      nextAdminIds = [nextMemberIds[0]];
    }

    nextGroups.push(
      normalizeGroup(
        {
          ...prev,
          name: typeof inc.name === "string" && inc.name.trim() ? inc.name.trim() : prev.name,
          description: typeof inc.description === "string" ? inc.description.trim() : prev.description,
          avatar: typeof inc.avatar === "string" ? inc.avatar : prev.avatar,
          onlyAdminsCanMessage:
            typeof inc.onlyAdminsCanMessage === "boolean"
              ? inc.onlyAdminsCanMessage
              : prev.onlyAdminsCanMessage,
          createdBy: nextCreatedBy,
          createdByName: nextCreatedByName,
          memberIds: nextMemberIds,
          adminIds: nextAdminIds,
          members: getMemberNamesFromIds(nextMemberIds, state),
        },
        state
      )
    );
  }

  // Handle brand-new groups & private DMs created by this user
  const addedGroups = [];
  const canStartDm = isHrOrAdminUser(session, state);
  for (const inc of incomingList) {
    if (!inc || !inc.id || existingMap.has(inc.id)) continue;

    if (isDmGroup(inc)) {
      // STRICT RULE: Only Super Admin or HR can initiate 1-on-1 Direct Messages
      if (!canStartDm) continue;
      const otherIds = Array.isArray(inc.memberIds)
        ? Array.from(new Set(inc.memberIds.filter((id) => id && id !== userId)))
        : [];
      if (otherIds.length !== 1) continue;
      const otherId = otherIds[0];
      const canonicalDmId = makeDmGroupId(userId, otherId);
      if (existingMap.has(canonicalDmId) || addedGroups.some((g) => g.id === canonicalDmId)) {
        continue;
      }
      const dmMemberIds = [userId, otherId];
      addedGroups.push(
        normalizeGroup(
          {
            id: canonicalDmId,
            type: "dm",
            name: inc.name || "Direct Message",
            description: "Private 1-on-1 conversation",
            createdBy: userId,
            createdByName: session.name || "Admin",
            memberIds: dmMemberIds,
            adminIds: [userId],
            members: getMemberNamesFromIds(dmMemberIds, state),
            avatar: "",
            onlyAdminsCanMessage: false,
            createdAt: inc.createdAt || new Date().toISOString(),
          },
          state
        )
      );
      continue;
    }

    const memberIds = Array.isArray(inc.memberIds)
      ? Array.from(new Set([userId, ...inc.memberIds.filter(Boolean)]))
      : [userId];
    const adminIds = Array.isArray(inc.adminIds)
      ? Array.from(new Set([userId, ...inc.adminIds.filter((id) => memberIds.includes(id))]))
      : [userId];

    addedGroups.push(
      normalizeGroup(
        {
          ...inc,
          type: "group",
          createdBy: userId,
          createdByName: session.name || "Admin",
          memberIds,
          adminIds,
          members: getMemberNamesFromIds(memberIds, state),
          avatar: typeof inc.avatar === "string" ? inc.avatar : "",
          onlyAdminsCanMessage: Boolean(inc.onlyAdminsCanMessage),
          createdAt: inc.createdAt || new Date().toISOString(),
        },
        state
      )
    );
  }

  return { groups: [...addedGroups, ...nextGroups], deletedGroupIds };
}

const UNSEND_GRACE_MS = 65 * 1000; // 1 min window + 5s network grace

function mergeMessagesSecurely(existingMessages, incomingMessages, nextGroups, deletedGroupIds, session, state) {
  const userId = session.id;
  const isSuperAdmin = session.userType === "admin";
  const deletedSet = new Set(deletedGroupIds);
  const groupMap = new Map(nextGroups.map((g) => [g.id, g]));

  const existingList = (existingMessages || []).filter((m) => !deletedSet.has(m.groupId));
  const existingMap = new Map(existingList.map((m) => [m.id, m]));
  const incomingList = Array.isArray(incomingMessages) ? incomingMessages : [];
  const incomingMap = new Map(incomingList.filter((m) => m && m.id).map((m) => [m.id, m]));
  const deletedFileIds = [];

  const canDeleteForEveryone = (msg, grp) => {
    if (isSuperAdmin) return true;
    if (isGroupAdmin(grp, userId, state)) return true;
    const isSender = msg.senderId ? msg.senderId === userId : msg.sender === session.name;
    if (!isSender) return false;
    const sentAt = Date.parse(msg.createdAt || "");
    if (!Number.isFinite(sentAt)) return false;
    return Date.now() - sentAt <= UNSEND_GRACE_MS;
  };

  // Keep messages in non-member groups untouched; support Delete for Me & Delete for Everyone
  const keptMessages = [];
  for (const prev of existingList) {
    const grp = groupMap.get(prev.groupId);
    if (!grp) continue;
    if (!isGroupMember(grp, userId, state)) {
      keptMessages.push(prev);
      continue;
    }

    const inc = incomingMap.get(prev.id);
    if (!inc) {
      // Legacy hard-delete fallback: allow only if eligible for Delete for Everyone
      if (canDeleteForEveryone(prev, grp)) {
        for (const att of prev.attachments || []) {
          if (att?.id) deletedFileIds.push(att.id);
        }
        continue;
      }
      keptMessages.push(prev);
      continue;
    }

    // Handle "Delete for Everyone" (Unsend within 1 min for sender, anytime for Admin)
    if (inc.deletedForEveryone && !prev.deletedForEveryone) {
      if (canDeleteForEveryone(prev, grp)) {
        for (const att of prev.attachments || []) {
          if (att?.id) deletedFileIds.push(att.id);
        }
        keptMessages.push({
          ...prev,
          text: "",
          tag: null,
          attachments: [],
          deletedForEveryone: true,
          deletedById: userId,
          deletedByName: session.name || "Member",
          deletedAt: new Date().toISOString(),
        });
        continue;
      }
    }

    // Handle "Delete for Me" (strictly scoped to caller's own userId)
    const prevHidden = Array.isArray(prev.deletedForIds) ? prev.deletedForIds : [];
    const incHidden = Array.isArray(inc.deletedForIds) ? inc.deletedForIds : [];
    const callerWantsHide = incHidden.includes(userId);
    const nextHidden = callerWantsHide
      ? Array.from(new Set([...prevHidden, userId]))
      : prevHidden;

    if (nextHidden.length !== prevHidden.length) {
      keptMessages.push({ ...prev, deletedForIds: nextHidden });
    } else {
      keptMessages.push(prev);
    }
  }

  // Validate newly added messages
  const newMessages = [];
  for (const inc of incomingList) {
    if (!inc || !inc.id || existingMap.has(inc.id)) continue;
    const grp = groupMap.get(inc.groupId);
    if (!grp) continue;
    if (!canSendInGroup(grp, userId, state)) continue; // Strictly block non-members & non-admins when restricted!

    newMessages.push({
      ...inc,
      senderId: userId,
      sender: session.name || inc.sender || "Member",
      role: session.role || inc.role || "Member",
      createdAt: inc.createdAt || new Date().toISOString(),
    });
  }

  return { messages: [...keptMessages, ...newMessages], deletedFileIds };
}

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { ok: false, configured: false, error: "Supabase is not configured yet." },
      { status: 503 }
    );
  }

  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ ok: false, configured: true, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const state = await fetchSupabaseState();
    const statusCheck = checkLiveAccountStatus(state, session);
    if (!statusCheck.allowed) {
      await clearServerSessionCookie();
      return NextResponse.json(
        {
          ok: false,
          configured: true,
          revoked: true,
          status: statusCheck.status,
          reason: statusCheck.reason,
          error: statusCheck.error,
        },
        { status: 403 }
      );
    }

    const liveSession =
      session.userType === "admin"
        ? session
        : {
            ...session,
            permissions: statusCheck.permissions,
            name: statusCheck.name || session.name,
            role: statusCheck.role || session.role,
          };

    return NextResponse.json({
      ok: true,
      configured: true,
      session: liveSession,
      state: sanitizeStateForSession(state, liveSession),
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, configured: true, error: err?.message || "Failed to load state" },
      { status: 500 }
    );
  }
}

const LOCKED_PAID_FIELDS = [
  "status",
  "paidOn",
  "basic",
  "hra",
  "specialAllowance",
  "conveyance",
  "bonus",
  "arrears",
  "epf",
  "esi",
  "professionalTax",
  "tds",
  "lopDays",
  "lopDeduction",
  "lopManualOverride",
  "payrollBasis",
  "leaveIsPaid",
  "deduction",
  "employerPf",
  "employerEsi",
  "paidDays",
];

// Once a salary record is marked Paid, it cannot be reverted to Pending/Unpaid or financially altered.
function enforceLockedPaidSalaryRecords(existingRecords = [], incomingRecords = []) {
  const prevPaidMap = new Map();
  for (const r of Array.isArray(existingRecords) ? existingRecords : []) {
    if (r?.personId && r?.month && r.status === "Paid") {
      prevPaidMap.set(`${r.personId}::${r.month}`, r);
    }
  }
  const seenKeys = new Set();
  const next = (Array.isArray(incomingRecords) ? incomingRecords : []).map((r) => {
    if (!r?.personId || !r?.month) return r;
    const key = `${r.personId}::${r.month}`;
    seenKeys.add(key);
    const locked = prevPaidMap.get(key);
    if (!locked) return r;
    const mergedRec = { ...r };
    for (const f of LOCKED_PAID_FIELDS) {
      if (locked[f] !== undefined) mergedRec[f] = locked[f];
    }
    return mergedRec;
  });
  for (const [key, locked] of prevPaidMap.entries()) {
    if (!seenKeys.has(key)) next.push(locked);
  }
  return next;
}

export async function PUT(request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { ok: false, configured: false, error: "Supabase is not configured yet." },
      { status: 503 }
    );
  }

  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ ok: false, configured: true, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const incoming = body?.state;
    if (!incoming || typeof incoming !== "object") {
      return NextResponse.json({ ok: false, error: "Invalid state payload" }, { status: 400 });
    }

    const existing = await fetchSupabaseState();
    const statusCheck = checkLiveAccountStatus(existing, session);
    if (!statusCheck.allowed) {
      await clearServerSessionCookie();
      return NextResponse.json(
        {
          ok: false,
          configured: true,
          revoked: true,
          status: statusCheck.status,
          reason: statusCheck.reason,
          error: statusCheck.error,
        },
        { status: 403 }
      );
    }

    const liveSession =
      session.userType === "admin"
        ? session
        : {
            ...session,
            permissions: statusCheck.permissions,
            name: statusCheck.name || session.name,
            role: statusCheck.role || session.role,
          };

    const isAdmin = liveSession.userType === "admin";
    let merged;
    let keysToWrite = [];
    let deletedGroupIds = [];
    let deletedFileIds = [];

    if (isAdmin) {
      merged = prepareStatePasswordsForSave({ ...existing, ...incoming }, existing);
      keysToWrite = Object.keys(incoming);

      // Security lock: Super Admin login email & password can ONLY be changed via verified Email OTP API
      if (merged.settings && existing.settings) {
        merged.settings = {
          ...merged.settings,
          adminEmail: existing.settings.adminEmail,
          adminPassword: existing.settings.adminPassword,
        };
      }

      // Preserve hashed employee/intern passwords inside Trash & on restore
      if (incoming.trash !== undefined && Array.isArray(incoming.trash)) {
        const prevTrashMap = new Map((existing.trash || []).map((t) => [t.id, t]));
        const prevEmpMap = new Map((existing.employees || []).map((e) => [e.id, e]));
        const prevIntMap = new Map((existing.interns || []).map((i) => [i.id, i]));
        merged.trash = incoming.trash.map((t) => {
          if (!t || (t.entity !== "employees" && t.entity !== "interns") || !t.record) return t;
          if (t.record.password) return t;
          const fromTrash = prevTrashMap.get(t.id)?.record?.password;
          const fromLive =
            t.entity === "employees"
              ? prevEmpMap.get(t.record.id)?.password
              : prevIntMap.get(t.record.id)?.password;
          return {
            ...t,
            record: { ...t.record, password: fromTrash || fromLive || "" },
          };
        });
      }
      if (incoming.employees !== undefined && Array.isArray(existing.trash)) {
        const trashedEmpPwd = new Map(
          existing.trash
            .filter((t) => t?.entity === "employees" && t?.record?.id && t?.record?.password)
            .map((t) => [t.record.id, t.record.password])
        );
        const prevEmpIds = new Set((existing.employees || []).map((e) => e.id));
        merged.employees = merged.employees.map((e) => {
          const origClientPwd = (incoming.employees || []).find((x) => x.id === e.id)?.password;
          if (!prevEmpIds.has(e.id) && !origClientPwd && trashedEmpPwd.has(e.id)) {
            return { ...e, password: trashedEmpPwd.get(e.id) };
          }
          return e;
        });
      }
      if (incoming.interns !== undefined && Array.isArray(existing.trash)) {
        const trashedIntPwd = new Map(
          existing.trash
            .filter((t) => t?.entity === "interns" && t?.record?.id && t?.record?.password)
            .map((t) => [t.record.id, t.record.password])
        );
        const prevIntIds = new Set((existing.interns || []).map((i) => i.id));
        merged.interns = merged.interns.map((i) => {
          const origClientPwd = (incoming.interns || []).find((x) => x.id === i.id)?.password;
          if (!prevIntIds.has(i.id) && !origClientPwd && trashedIntPwd.has(i.id)) {
            return { ...i, password: trashedIntPwd.get(i.id) };
          }
          return i;
        });
      }

      if (incoming.groups !== undefined) {
        const res = mergeGroupsSecurely(existing.groups, incoming.groups, liveSession, merged);
        merged.groups = res.groups;
        deletedGroupIds = res.deletedGroupIds;
        if (!keysToWrite.includes("groups")) keysToWrite.push("groups");
      }
      if (incoming.messages !== undefined || deletedGroupIds.length > 0) {
        const msgRes = mergeMessagesSecurely(
          existing.messages,
          incoming.messages !== undefined ? incoming.messages : existing.messages,
          merged.groups || existing.groups || [],
          deletedGroupIds,
          liveSession,
          merged
        );
        merged.messages = msgRes.messages;
        deletedFileIds = msgRes.deletedFileIds;
        if (!keysToWrite.includes("messages")) keysToWrite.push("messages");
      }
    } else {
      // Server-side RBAC: allow HR & delegated users to save ONLY the modules they are granted.
      // Super Admin login email/password & settings remain strictly locked to Super Admin.
      const perms = new Set(liveSession.permissions || []);
      const isHr = isHrOrAdminUser(liveSession, existing);
      merged = { ...existing };

      const allowedMap = [
        ["blogs", "blogs"],
        ["blogs", "blogTemplates"],
        ["leads", "leads"],
        ["work", "tasks"],
        ["work", "clients"],
        ["work", "onboardingLinks"],
        ["work", "invoices"],
        ["work", "quotations"],
        ["employees", "onboardingLinks"],
        ["interns", "onboardingLinks"],
        ["quotations", "quotations"],
        ["invoices", "invoices"],
        ["documents", "documents"],
        ["salary", "salaryRecords"],
      ];

      for (const [perm, key] of allowedMap) {
        if (perms.has(perm) && incoming[key] !== undefined && !keysToWrite.includes(key)) {
          merged[key] = incoming[key];
          keysToWrite.push(key);
        }
      }

      // Allow HR with attendance permission to mark & edit attendance
      if (isHr && perms.has("attendance") && incoming.attendance !== undefined) {
        merged.attendance = incoming.attendance;
        keysToWrite.push("attendance");
      }

      // Allow users granted "employees" / "interns" access to manage staff records safely
      // while preserving existing hashed passwords and hashing any newly set password.
      if (
        (perms.has("employees") && incoming.employees !== undefined) ||
        (perms.has("interns") && incoming.interns !== undefined)
      ) {
        const peoplePatch = {};
        if (perms.has("employees") && incoming.employees !== undefined) {
          peoplePatch.employees = incoming.employees;
        }
        if (perms.has("interns") && incoming.interns !== undefined) {
          peoplePatch.interns = incoming.interns;
        }
        const safePeople = prepareStatePasswordsForSave(
          { ...existing, ...peoplePatch },
          existing
        );
        if (peoplePatch.employees !== undefined) {
          merged.employees = safePeople.employees;
          keysToWrite.push("employees");
        }
        if (peoplePatch.interns !== undefined) {
          merged.interns = safePeople.interns;
          keysToWrite.push("interns");
        }
      }

      // Reminder RBAC: Only Admin & HR can assign reminders to others or "All".
      // Regular employees/interns can only create self-reminders and manage their own.
      if (perms.has("reminders") && incoming.reminders !== undefined && Array.isArray(incoming.reminders)) {
        const existingReminders = Array.isArray(existing.reminders) ? existing.reminders : [];
        if (canAssignReminders(liveSession, existing)) {
          merged.reminders = incoming.reminders.map((r) => {
            if (!r || typeof r !== "object") return r;
            const prevRem = existingReminders.find((x) => x?.id === r.id);
            if (prevRem) return r;
            return {
              ...r,
              createdById: r.createdById || liveSession.id,
              createdByName: r.createdByName || liveSession.name,
            };
          });
          keysToWrite.push("reminders");
        } else {
          const existingMap = new Map(existingReminders.filter((r) => r?.id).map((r) => [r.id, r]));
          const incomingIds = new Set(incoming.reminders.filter((r) => r?.id).map((r) => r.id));
          const nextReminders = [];

          // Keep/update existing reminders securely
          for (const prevRem of existingReminders) {
            if (!prevRem?.id) continue;
            const visible = isReminderVisibleToUser(prevRem, liveSession, existing);
            // Non-HR cannot see or delete reminders belonging to others
            if (!visible) {
              nextReminders.push(prevRem);
              continue;
            }
            const incRem = incoming.reminders.find((x) => x?.id === prevRem.id);
            if (!incomingIds.has(prevRem.id)) {
              // Only allow deleting reminders this user created themselves (never HR/Admin/group reminders)
              const ownCreated =
                !isGroupAssignee(prevRem) && prevRem.createdById === liveSession.id;
              if (!ownCreated) {
                nextReminders.push(prevRem);
              }
              continue;
            }
            if (isGroupAssignee(prevRem)) {
              // For group reminders (All / All Employees / All Interns), regular user can only toggle their own ID in doneByIds
              const doneBy = Array.isArray(prevRem.doneByIds) ? prevRem.doneByIds : [];
              const incHasMe =
                Array.isArray(incRem?.doneByIds) && incRem.doneByIds.includes(liveSession.id);
              const nextDoneBy = incHasMe
                ? Array.from(new Set([...doneBy, liveSession.id]))
                : doneBy.filter((id) => id !== liveSession.id);
              nextReminders.push({ ...prevRem, doneByIds: nextDoneBy });
            } else {
              nextReminders.push({
                ...prevRem,
                done: Boolean(incRem?.done),
              });
            }
          }

          // Newly created reminders by non-HR are strictly forced to self-assignment
          for (const incRem of incoming.reminders) {
            if (!incRem?.id || existingMap.has(incRem.id)) continue;
            nextReminders.unshift({
              ...incRem,
              assignedToId: liveSession.id,
              assignedTo: liveSession.name,
              createdById: liveSession.id,
              createdByName: liveSession.name,
              done: Boolean(incRem.done),
              doneByIds: [],
            });
          }

          merged.reminders = nextReminders;
          keysToWrite.push("reminders");
        }
      }

      // Notice RBAC: Only Admin, HR, or users with "notices_post" permission can create/edit/delete notices.
      // Preserve notices not visible to this user so they can never wipe someone else's targeted notice.
      if (incoming.notices !== undefined && Array.isArray(incoming.notices)) {
        if (canPostNotices(liveSession, existing)) {
          const hiddenExisting = (existing.notices || []).filter(
            (n) => !isNoticeVisibleToUser(n, liveSession, existing)
          );
          const incomingNormalized = incoming.notices.map((n) => {
            if (!n || typeof n !== "object") return n;
            const prevNotice = (existing.notices || []).find((x) => x?.id === n.id);
            if (prevNotice) return n;
            return {
              ...n,
              authorId: n.authorId || liveSession.id,
              author: n.author || liveSession.name,
              readByIds: Array.isArray(n.readByIds)
                ? Array.from(new Set([...n.readByIds, liveSession.id]))
                : [liveSession.id],
            };
          });
          merged.notices = [...incomingNormalized, ...hiddenExisting];
          keysToWrite.push("notices");
        }
      }

      if (perms.has("chat") && incoming.groups !== undefined) {
        const res = mergeGroupsSecurely(existing.groups, incoming.groups, liveSession, existing);
        merged.groups = res.groups;
        deletedGroupIds = res.deletedGroupIds;
        keysToWrite.push("groups");
      }
      if (perms.has("chat") && (incoming.messages !== undefined || deletedGroupIds.length > 0)) {
        const msgRes = mergeMessagesSecurely(
          existing.messages,
          incoming.messages !== undefined ? incoming.messages : existing.messages,
          merged.groups || existing.groups || [],
          deletedGroupIds,
          liveSession,
          existing
        );
        merged.messages = msgRes.messages;
        deletedFileIds = msgRes.deletedFileIds;
        keysToWrite.push("messages");
      }

      if (incoming.trash !== undefined && Array.isArray(incoming.trash)) {
        const existingTrash = Array.isArray(existing.trash) ? existing.trash : [];
        if (perms.has("trash")) {
          // Preserve hashed employee/intern passwords inside Trash & on restore
          const prevTrashMap = new Map(existingTrash.map((t) => [t.id, t]));
          merged.trash = incoming.trash.map((t) => {
            if (!t || (t.entity !== "employees" && t.entity !== "interns") || !t.record) return t;
            if (t.record.password) return t;
            const prevPwd = prevTrashMap.get(t.id)?.record?.password;
            return { ...t, record: { ...t.record, password: prevPwd || "" } };
          });
          keysToWrite.push("trash");
        } else {
          // Non-admins without Trash management may only append newly deleted records for entities they can edit
          const existingTrashIds = new Set(existingTrash.map((t) => t?.id));
          const allowedEntities = new Set();
          if (perms.has("work")) {
            allowedEntities.add("clients");
            allowedEntities.add("invoices");
            allowedEntities.add("quotations");
          }
          if (perms.has("employees")) allowedEntities.add("employees");
          if (perms.has("interns")) allowedEntities.add("interns");
          if (perms.has("quotations")) allowedEntities.add("quotations");
          if (perms.has("invoices")) allowedEntities.add("invoices");
          const prevEmpMap = new Map((existing.employees || []).map((e) => [e.id, e]));
          const prevIntMap = new Map((existing.interns || []).map((i) => [i.id, i]));
          const appended = incoming.trash
            .filter(
              (t) => t && t.id && !existingTrashIds.has(t.id) && allowedEntities.has(t.entity) && t.record
            )
            .map((t) => {
              if (t.entity === "employees" || t.entity === "interns") {
                const livePwd =
                  t.entity === "employees"
                    ? prevEmpMap.get(t.record.id)?.password
                    : prevIntMap.get(t.record.id)?.password;
                return { ...t, record: { ...t.record, password: livePwd || "" } };
              }
              return t;
            });
          if (appended.length > 0) {
            merged.trash = [...appended, ...existingTrash].slice(0, 120);
            keysToWrite.push("trash");
          }
        }
      }

      if (incoming.activity !== undefined) {
        merged.activity = incoming.activity;
        keysToWrite.push("activity");
      }
    }

    if (keysToWrite.includes("salaryRecords")) {
      merged.salaryRecords = enforceLockedPaidSalaryRecords(
        existing.salaryRecords,
        merged.salaryRecords
      );
    }

    if (keysToWrite.length > 0) {
      await saveSupabaseState(merged, Array.from(new Set(keysToWrite)));
    }
    if (deletedGroupIds.length > 0) {
      await Promise.all(deletedGroupIds.map((gid) => deleteChatFilesForGroup(gid)));
    }
    if (deletedFileIds.length > 0) {
      await Promise.all(Array.from(new Set(deletedFileIds)).map((fid) => deleteChatFileById(fid)));
    }

    return NextResponse.json({
      ok: true,
      configured: true,
      session: liveSession,
      state: sanitizeStateForSession(merged, liveSession),
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, configured: true, error: err?.message || "Failed to save state" },
      { status: 500 }
    );
  }
}
