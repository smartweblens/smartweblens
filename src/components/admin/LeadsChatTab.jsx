"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  Download,
  MessageSquarePlus,
  Send,
  Trash2,
  Plus,
  Users,
  X,
  Hash,
  Camera,
  Crown,
  Shield,
  ShieldCheck,
  ShieldOff,
  UserPlus,
  UserMinus,
  LogOut,
  Lock,
  Paperclip,
  Image as ImageIcon,
  FileText,
  Settings,
  CheckSquare,
  Square,
  Eye,
  Ban,
} from "lucide-react";
import {
  compressImageToDataUrl,
  exportToCSV,
  flushAdminPatchNow,
  formatDate,
  formatTime,
  getInitials,
  syncChatOnly,
  uid,
  updateAdminDB,
} from "@/lib/admin-store";
import {
  ALLOWED_DOC_EXTENSIONS,
  ALLOWED_IMAGE_MIMES,
  MAX_CHAT_FILE_BYTES,
  canSendInGroup,
  formatFileSize,
  getDirectoryPeople,
  getDmOtherPerson,
  getFileBadge,
  getFileExtension,
  getMemberNamesFromIds,
  isDmGroup,
  isGroupAdmin,
  isGroupCreator,
  isGroupMember,
  isHrOrAdminUser,
  makeDmGroupId,
  normalizeGroup,
} from "@/lib/chat-utils";

export function LeadsTab({ db, session, notify, onOpenChatGroup }) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    service: "Website Development",
    priority: "Medium",
    message: "",
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (db.leads || []).filter((l) => {
      const matchS = statusFilter === "All" || l.status === statusFilter;
      const matchQ =
        !q ||
        l.name.toLowerCase().includes(q) ||
        (l.email || "").toLowerCase().includes(q) ||
        (l.phone || "").includes(q) ||
        (l.service || "").toLowerCase().includes(q);
      return matchS && matchQ;
    });
  }, [db.leads, search, statusFilter]);

  const updateLead = (id, patch) => {
    updateAdminDB((prev) => ({
      ...prev,
      leads: (prev.leads || []).map((l) => (l.id === id ? { ...l, ...patch } : l)),
    }));
  };

  const handleAddLead = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    updateAdminDB(
      (prev) => ({
        ...prev,
        leads: [
          {
            id: uid("lead"),
            ...form,
            source: "Admin Manual",
            status: "New",
            assignedTo: session?.name || "Unassigned",
            notes: "",
            createdAt: new Date().toISOString(),
          },
          ...(prev.leads || []),
        ],
      }),
      { actor: session?.name, type: "Lead", message: `Added lead "${form.name}".` }
    );
    setForm({ name: "", email: "", phone: "", service: "Website Development", priority: "Medium", message: "" });
    setAddOpen(false);
    notify("Lead added!");
  };

  const createGroupFromLead = (lead) => {
    const existing = (db.groups || []).find((g) => g.linkedLeadId === lead.id);
    if (existing) {
      onOpenChatGroup(existing.id);
      return;
    }
    const newGrpId = uid("grp");
    const creatorId = session?.id || "super_admin";
    const memberIds = Array.from(
      new Set([creatorId, ...(db.employees || []).map((e) => e.id)])
    );
    updateAdminDB(
      (prev) => ({
        ...prev,
        groups: [
          {
            id: newGrpId,
            name: `Lead: ${lead.name}`,
            description: `${lead.service} · ${lead.phone || lead.email}`,
            createdBy: creatorId,
            createdByName: session?.name || "Super Admin",
            adminIds: [creatorId],
            memberIds,
            members: getMemberNamesFromIds(memberIds, prev),
            avatar: "",
            onlyAdminsCanMessage: false,
            linkedLeadId: lead.id,
            createdAt: new Date().toISOString(),
          },
          ...(prev.groups || []),
        ],
        messages: [
          ...(prev.messages || []),
          {
            id: uid("msg"),
            groupId: newGrpId,
            sender: session?.name || "Super Admin",
            role: session?.role || "Admin",
            text: `📌 New Inquiry Discussion — Client: ${lead.name} | Service: ${lead.service} | Phone: ${lead.phone || "N/A"} | Email: ${lead.email || "N/A"}\nMessage: "${lead.message || "—"}"`,
            tag: "Lead",
            createdAt: new Date().toISOString(),
          },
        ],
      }),
      { actor: session?.name, type: "Chat", message: `Created group chat for lead "${lead.name}".` }
    );
    notify(`Group created for ${lead.name}!`);
    onOpenChatGroup(newGrpId);
  };

  const deleteLead = (lead) => {
    updateAdminDB((prev) => ({
      ...prev,
      leads: (prev.leads || []).filter((l) => l.id !== lead.id),
    }));
    notify("Lead removed");
  };

  const staffNames = [
    "Unassigned",
    ...(db.employees || []).map((e) => e.name),
    ...(db.interns || []).map((i) => i.name),
  ];

  return (
    <div className="swld-card">
      <div className="swld-card-head">
        <div>
          <div className="swld-card-title">Contact Form Leads (Internal Group Workflow)</div>
          <div className="swld-card-sub">
            Website contact inquiries land here — click &ldquo;Group Chat&rdquo; to discuss internally instead of WhatsApp.
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            className="swld-btn swld-btn-ghost swld-btn-sm"
            onClick={() => exportToCSV("smartweblens-leads.csv", db.leads || [])}
          >
            <Download size={14} /> Export CSV
          </button>
          <button
            type="button"
            className="swld-btn swld-btn-primary swld-btn-sm"
            onClick={() => setAddOpen(true)}
          >
            <Plus size={14} /> Add Lead
          </button>
        </div>
      </div>

      <div className="swld-toolbar">
        <div className="swld-search-wrap">
          <Search size={15} />
          <input
            className="swld-input"
            placeholder="Search client, service, phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="swld-tabs">
          {["All", "New", "Contacted", "In Progress", "Converted", "Closed"].map((st) => (
            <button
              key={st}
              type="button"
              className={`swld-tab ${statusFilter === st ? "active" : ""}`}
              onClick={() => setStatusFilter(st)}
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
              <th>Client & Message</th>
              <th>Service</th>
              <th>Status</th>
              <th>Assigned To</th>
              <th>Received</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((lead) => (
              <tr key={lead.id}>
                <td style={{ maxWidth: 320 }}>
                  <div style={{ fontWeight: 700, color: "var(--d-heading)" }}>{lead.name}</div>
                  <div style={{ fontSize: 11.5, color: "var(--d-teal-text)" }}>
                    {lead.phone} {lead.email ? `· ${lead.email}` : ""}
                  </div>
                  <div style={{ fontSize: 12, color: "var(--d-muted)", marginTop: 3 }}>
                    {lead.message}
                  </div>
                </td>
                <td>
                  <span className="swld-badge swld-badge-info">{lead.service}</span>
                  <div style={{ fontSize: 10.5, color: "var(--d-subtle)", marginTop: 4 }}>{lead.source}</div>
                </td>
                <td>
                  <select
                    className="swld-select"
                    style={{ width: 125, padding: "6px 8px", fontSize: 12 }}
                    value={lead.status}
                    onChange={(e) => updateLead(lead.id, { status: e.target.value })}
                  >
                    <option>New</option>
                    <option>Contacted</option>
                    <option>In Progress</option>
                    <option>Converted</option>
                    <option>Closed</option>
                  </select>
                </td>
                <td>
                  <select
                    className="swld-select"
                    style={{ width: 135, padding: "6px 8px", fontSize: 12 }}
                    value={lead.assignedTo || "Unassigned"}
                    onChange={(e) => updateLead(lead.id, { assignedTo: e.target.value })}
                  >
                    {staffNames.map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </td>
                <td style={{ whiteSpace: "nowrap", fontSize: 12 }}>
                  <div>{formatDate(lead.createdAt)}</div>
                  <div style={{ color: "var(--d-subtle)" }}>{formatTime(lead.createdAt)}</div>
                </td>
                <td>
                  <div className="swld-row-actions">
                    <button
                      type="button"
                      className="swld-btn swld-btn-primary swld-btn-sm"
                      onClick={() => createGroupFromLead(lead)}
                      title="Create / Open internal chat group"
                    >
                      <MessageSquarePlus size={13} /> Group Chat
                    </button>
                    <button
                      type="button"
                      className="swld-btn swld-btn-danger swld-btn-sm"
                      onClick={() => deleteLead(lead)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {addOpen && (
        <div className="swld-modal-backdrop" onClick={() => setAddOpen(false)}>
          <div className="swld-modal" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
            <div className="swld-modal-head">
              <div className="swld-modal-title">Add Manual Lead</div>
              <button type="button" className="swld-icon-btn" onClick={() => setAddOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleAddLead}>
              <div className="swld-form-grid">
                <div className="swld-field">
                  <label className="swld-label">Client Name *</label>
                  <input className="swld-input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Phone</label>
                  <input className="swld-input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Email</label>
                  <input className="swld-input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Service</label>
                  <select className="swld-select" value={form.service} onChange={(e) => setForm({ ...form, service: e.target.value })}>
                    <option>Website Development</option>
                    <option>Android App Development</option>
                    <option>E-Commerce Website</option>
                    <option>Custom Software / ERP</option>
                    <option>SEO & Digital Marketing</option>
                  </select>
                </div>
                <div className="swld-field swld-col-span-2">
                  <label className="swld-label">Requirement Message</label>
                  <textarea className="swld-textarea" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
                </div>
              </div>
              <div className="swld-modal-foot">
                <button type="button" className="swld-btn swld-btn-ghost" onClick={() => setAddOpen(false)}>Cancel</button>
                <button type="submit" className="swld-btn swld-btn-primary">Save Lead</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const fileToBase64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read file."));
    reader.onload = () => {
      const result = String(reader.result || "");
      const idx = result.indexOf(",");
      resolve(idx !== -1 ? result.slice(idx + 1) : result);
    };
    reader.readAsDataURL(file);
  });

function GroupAvatar({ group, size = 34 }) {
  if (group?.avatar) {
    return (
      <img
        src={group.avatar}
        alt={group.name || "Group"}
        style={{
          width: size,
          height: size,
          borderRadius: "50%",
          objectFit: "cover",
          flexShrink: 0,
          border: "1px solid var(--d-border)",
        }}
      />
    );
  }
  return (
    <span
      className="swld-avatar sm"
      style={{ width: size, height: size, flexShrink: 0 }}
    >
      <Hash size={Math.max(12, Math.round(size * 0.42))} />
    </span>
  );
}

export function ChatTab({ db, session, notify, activeGroupId, onSelectGroup }) {
  const userId = session?.id || "super_admin";
  const directory = useMemo(() => getDirectoryPeople(db), [db]);
  const directoryMap = useMemo(
    () => new Map(directory.map((p) => [p.id, p])),
    [directory]
  );

  // Strictly show ONLY groups & DMs this user belongs to
  const allThreads = useMemo(() => {
    return (db.groups || [])
      .map((g) => normalizeGroup(g, db))
      .filter((g) => isGroupMember(g, userId, db));
  }, [db, userId]);

  const groups = useMemo(() => allThreads.filter((g) => !isDmGroup(g)), [allThreads]);
  const dmThreads = useMemo(() => allThreads.filter((g) => isDmGroup(g)), [allThreads]);
  const canStartDm = useMemo(() => isHrOrAdminUser(session, db), [session, db]);

  const selectedId =
    activeGroupId && allThreads.some((g) => g.id === activeGroupId)
      ? activeGroupId
      : groups[0]?.id || dmThreads[0]?.id || null;
  const activeGroup = allThreads.find((g) => g.id === selectedId) || null;
  const activeIsDm = isDmGroup(activeGroup);
  const activeDmPerson = activeIsDm ? getDmOtherPerson(activeGroup, userId, db) : null;
  const amAdmin = activeGroup ? isGroupAdmin(activeGroup, userId, db) : false;
  const amCreator = activeGroup ? isGroupCreator(activeGroup, userId, db) : false;
  const canSend = activeGroup ? canSendInGroup(activeGroup, userId, db) : false;

  const [text, setText] = useState("");
  const [tag, setTag] = useState("");
  const [pendingFiles, setPendingFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [dmModalOpen, setDmModalOpen] = useState(false);
  const [dmSearch, setDmSearch] = useState("");
  const [infoOpen, setInfoOpen] = useState(false);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [lightboxImg, setLightboxImg] = useState(null);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedMsgIds, setSelectedMsgIds] = useState([]);
  const [deleteTargetIds, setDeleteTargetIds] = useState(null); // array of msg ids for delete modal
  const [loadedFileIds, setLoadedFileIds] = useState(() => new Set());
  const [autoDownload, setAutoDownload] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem("swl-chat-auto-download") === "true";
  });
  const [nowTs, setNowTs] = useState(() => Date.now());
  const [grpForm, setGrpForm] = useState({
    name: "",
    description: "",
    avatar: "",
    onlyAdminsCanMessage: false,
    memberIds: [userId],
  });

  // Refresh clock every 10s so 1-minute Unsend window updates accurately
  useEffect(() => {
    const id = setInterval(() => setNowTs(Date.now()), 10000);
    return () => clearInterval(id);
  }, []);

  // Fast real-time chat sync via lightweight /api/chat/sync endpoint (1.2s interval)
  useEffect(() => {
    syncChatOnly();
    const id = setInterval(() => {
      if (document.visibilityState === "visible") {
        syncChatOnly();
      }
    }, 1200);
    const onFocus = () => {
      syncChatOnly();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        syncChatOnly();
      }
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const toggleAutoDownload = () => {
    setAutoDownload((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        window.localStorage.setItem("swl-chat-auto-download", String(next));
      }
      notify(
        next
          ? "Auto-download ON — Images will load automatically"
          : "Auto-download OFF — Tap to load images & files"
      );
      return next;
    });
  };

  const markFileLoaded = (fileId) => {
    setLoadedFileIds((prev) => {
      const next = new Set(prev);
      next.add(fileId);
      return next;
    });
  };

  const imgInputRef = useRef(null);
  const docInputRef = useRef(null);
  const messagesBoxRef = useRef(null);
  const messagesEndRef = useRef(null);
  const prevGroupIdRef = useRef(null);
  const prevLastMsgIdRef = useRef(null);
  const prevMsgCountRef = useRef(0);

  const groupMessages = (db.messages || []).filter(
    (m) =>
      m.groupId === selectedId &&
      !(Array.isArray(m.deletedForIds) && m.deletedForIds.includes(userId))
  );

  // Auto-scroll on group switch, own send, or incoming message when near bottom
  const lastMsg = groupMessages[groupMessages.length - 1] || null;
  const lastMsgId = lastMsg?.id || null;
  const msgCount = groupMessages.length;
  const lastMsgMine = lastMsg
    ? lastMsg.senderId
      ? lastMsg.senderId === userId
      : lastMsg.sender === session?.name
    : false;

  useEffect(() => {
    const box = messagesBoxRef.current;
    const end = messagesEndRef.current;
    if (!box || !end) return;

    const switchedGroup = prevGroupIdRef.current !== selectedId;
    const hasNewMsg =
      lastMsgId !== prevLastMsgIdRef.current || msgCount > prevMsgCountRef.current;

    prevGroupIdRef.current = selectedId;
    prevLastMsgIdRef.current = lastMsgId;
    prevMsgCountRef.current = msgCount;

    if (switchedGroup) {
      end.scrollIntoView({ behavior: "auto", block: "end" });
      return;
    }

    if (hasNewMsg) {
      const distanceFromBottom = box.scrollHeight - box.scrollTop - box.clientHeight;
      if (lastMsgMine || distanceFromBottom < 180) {
        end.scrollIntoView({ behavior: "smooth", block: "end" });
      }
    }
  }, [selectedId, lastMsgId, msgCount, lastMsgMine]);

  const isSuperAdmin = session?.userType === "admin";
  const UNSEND_WINDOW_MS = 60 * 1000;

  const canUnsendMessage = (msg) => {
    if (!msg || msg.deletedForEveryone) return false;
    if (isSuperAdmin || amAdmin) return true;
    const mine = msg.senderId ? msg.senderId === userId : msg.sender === session?.name;
    if (!mine) return false;
    const sentAt = Date.parse(msg.createdAt || "");
    if (!Number.isFinite(sentAt)) return false;
    return nowTs - sentAt <= UNSEND_WINDOW_MS;
  };

  const toggleSelectMsg = (msgId) => {
    setSelectedMsgIds((prev) =>
      prev.includes(msgId) ? prev.filter((id) => id !== msgId) : [...prev, msgId]
    );
  };

  const exitSelectMode = () => {
    setSelectMode(false);
    setSelectedMsgIds([]);
  };

  const deleteMessagesForMe = (ids) => {
    if (!ids?.length) return;
    const idSet = new Set(ids);
    updateAdminDB((prev) => ({
      ...prev,
      messages: (prev.messages || []).map((m) => {
        if (!idSet.has(m.id)) return m;
        const hidden = Array.isArray(m.deletedForIds) ? m.deletedForIds : [];
        return { ...m, deletedForIds: Array.from(new Set([...hidden, userId])) };
      }),
    }));
    setDeleteTargetIds(null);
    exitSelectMode();
    notify(ids.length === 1 ? "Message deleted for you" : `${ids.length} messages deleted for you`);
  };

  const deleteMessagesForEveryone = (ids) => {
    if (!ids?.length) return;
    const idSet = new Set(ids);
    const nowIso = new Date().toISOString();
    updateAdminDB(
      (prev) => ({
        ...prev,
        messages: (prev.messages || []).map((m) => {
          if (!idSet.has(m.id)) return m;
          if (!canUnsendMessage(m)) return m;
          return {
            ...m,
            text: "",
            tag: null,
            attachments: [],
            deletedForEveryone: true,
            deletedById: userId,
            deletedByName: session?.name || "Admin",
            deletedAt: nowIso,
          };
        }),
      }),
      {
        actor: session?.name,
        type: "Chat",
        message: `Deleted ${ids.length} message${ids.length === 1 ? "" : "s"} for everyone in "${activeGroup?.name || "group"}".`,
      }
    );
    setDeleteTargetIds(null);
    exitSelectMode();
    notify(
      ids.length === 1
        ? "Message deleted for everyone"
        : `${ids.length} messages deleted for everyone`
    );
  };

  const deleteTargetMsgs = deleteTargetIds
    ? groupMessages.filter((m) => deleteTargetIds.includes(m.id))
    : [];
  const allTargetsCanUnsend =
    deleteTargetMsgs.length > 0 && deleteTargetMsgs.every((m) => canUnsendMessage(m));
  const selectedMsgs = groupMessages.filter((m) => selectedMsgIds.includes(m.id));
  const allSelectedCanUnsend =
    selectedMsgs.length > 0 && selectedMsgs.every((m) => canUnsendMessage(m));

  const revokePreview = (item) => {
    if (item?.previewUrl) {
      URL.revokeObjectURL(item.previewUrl);
    }
  };

  const clearPendingFiles = () => {
    setPendingFiles((prev) => {
      prev.forEach(revokePreview);
      return [];
    });
  };

  const removePendingFile = (id) => {
    setPendingFiles((prev) => {
      const target = prev.find((p) => p.id === id);
      revokePreview(target);
      return prev.filter((p) => p.id !== id);
    });
  };

  const stageFiles = (fileList, forceImage = false) => {
    if (!fileList || !fileList.length) return;
    if (!canSend) {
      notify("Only group admins can send messages in this group");
      return;
    }

    const nextItems = [];
    for (const file of Array.from(fileList)) {
      const isImg = forceImage || ALLOWED_IMAGE_MIMES.includes(file.type);
      const ext = getFileExtension(file.name);
      if (!isImg && !ALLOWED_DOC_EXTENSIONS.includes(ext)) {
        notify("Allowed files: Images, PDF, Word (.doc/.docx), Excel (.xls/.xlsx), PowerPoint (.ppt/.pptx), CSV, TXT");
        continue;
      }
      if (!isImg && file.size > MAX_CHAT_FILE_BYTES) {
        notify(`"${file.name}" is too large (max 3 MB).`);
        continue;
      }
      nextItems.push({
        id: uid("pf"),
        file,
        isImg,
        name: file.name,
        mime: file.type || "application/octet-stream",
        size: file.size,
        previewUrl: isImg ? URL.createObjectURL(file) : "",
      });
    }

    if (nextItems.length > 0) {
      setPendingFiles((prev) => [...prev, ...nextItems]);
    }
  };

  const uploadSingleAttachment = async (item) => {
    let base64 = "";
    let mime = item.mime;
    let uploadName = item.name;

    if (item.isImg) {
      const dataUrl = await compressImageToDataUrl(item.file, {
        maxW: 1024,
        maxH: 1024,
        mime: "image/jpeg",
        quality: 0.78,
      });
      base64 = String(dataUrl).split(",")[1] || "";
      mime = "image/jpeg";
      if (!/\.(jpe?g)$/i.test(uploadName)) {
        uploadName = `${uploadName.replace(/\.[^.]+$/, "")}.jpg`;
      }
    } else {
      base64 = await fileToBase64(item.file);
    }

    const res = await fetch("/api/chat/files", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({
        groupId: selectedId,
        name: uploadName,
        mime,
        base64,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.ok || !data?.attachment) {
      throw new Error(data?.error || `Failed to upload "${item.name}".`);
    }
    return data.attachment;
  };

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!selectedId || !canSend || uploading) return;
    const caption = text.trim();
    if (!caption && pendingFiles.length === 0) return;

    if (pendingFiles.length === 0) {
      updateAdminDB((prev) => ({
        ...prev,
        messages: [
          ...(prev.messages || []),
          {
            id: uid("msg"),
            groupId: selectedId,
            senderId: userId,
            sender: session?.name || "Member",
            role: session?.role || "Member",
            text: caption,
            tag: tag || null,
            attachments: [],
            createdAt: new Date().toISOString(),
          },
        ],
      }));
      setText("");
      setTag("");
      flushAdminPatchNow();
      return;
    }

    setUploading(true);
    try {
      const uploadedAttachments = [];
      for (const item of pendingFiles) {
        const att = await uploadSingleAttachment(item);
        uploadedAttachments.push(att);
      }

      updateAdminDB((prev) => ({
        ...prev,
        messages: [
          ...(prev.messages || []),
          {
            id: uid("msg"),
            groupId: selectedId,
            senderId: userId,
            sender: session?.name || "Member",
            role: session?.role || "Member",
            text: caption,
            tag: tag || null,
            attachments: uploadedAttachments,
            createdAt: new Date().toISOString(),
          },
        ],
      }));
      flushAdminPatchNow();
      clearPendingFiles();
      setText("");
      setTag("");
      notify(
        uploadedAttachments.length === 1
          ? "Attachment sent!"
          : `${uploadedAttachments.length} attachments sent!`
      );
    } catch (err) {
      notify(err?.message || "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleGroupAvatarPick = async (file, onPicked) => {
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, {
        maxW: 256,
        maxH: 256,
        mime: "image/jpeg",
        quality: 0.8,
      });
      onPicked(dataUrl);
    } catch (err) {
      notify(err?.message || "Could not load image");
    }
  };

  const updateGroupRecord = (groupId, updater, logMsg = null) => {
    updateAdminDB(
      (prev) => ({
        ...prev,
        groups: (prev.groups || []).map((g) => {
          if (g.id !== groupId) return g;
          const norm = normalizeGroup(g, prev);
          const next = updater(norm, prev);
          return normalizeGroup(
            {
              ...next,
              members: getMemberNamesFromIds(next.memberIds, prev),
            },
            prev
          );
        }),
      }),
      logMsg ? { actor: session?.name, type: "Chat", message: logMsg } : null
    );
  };

  const createGroup = (e) => {
    e.preventDefault();
    if (!grpForm.name.trim()) return;
    const id = uid("grp");
    const memberIds = Array.from(new Set([userId, ...grpForm.memberIds]));
    updateAdminDB(
      (prev) => ({
        ...prev,
        groups: [
          {
            id,
            name: grpForm.name.trim(),
            description: grpForm.description.trim(),
            avatar: grpForm.avatar || "",
            onlyAdminsCanMessage: Boolean(grpForm.onlyAdminsCanMessage),
            createdBy: userId,
            createdByName: session?.name || "Admin",
            adminIds: [userId],
            memberIds,
            members: getMemberNamesFromIds(memberIds, prev),
            linkedLeadId: null,
            createdAt: new Date().toISOString(),
          },
          ...(prev.groups || []),
        ],
      }),
      { actor: session?.name, type: "Chat", message: `Created chat group "${grpForm.name.trim()}".` }
    );
    onSelectGroup(id);
    setGrpForm({
      name: "",
      description: "",
      avatar: "",
      onlyAdminsCanMessage: false,
      memberIds: [userId],
    });
    setNewOpen(false);
    notify("Chat group created!");
  };

  const deleteGroup = (grp) => {
    if (grp.id === "grp_general") {
      notify("General Team group cannot be deleted");
      return;
    }
    if (!isGroupAdmin(grp, userId, db)) {
      notify("Only group admins can delete this group");
      return;
    }
    if (grp.createdBy !== userId && grp.memberIds.includes(grp.createdBy) && session?.userType !== "admin") {
      notify("Only the group creator can delete this group");
      return;
    }
    updateAdminDB(
      (prev) => ({
        ...prev,
        groups: (prev.groups || []).filter((g) => g.id !== grp.id),
        messages: (prev.messages || []).filter((m) => m.groupId !== grp.id),
      }),
      { actor: session?.name, type: "Chat", message: `Deleted chat group "${grp.name}".` }
    );
    setInfoOpen(false);
    const remaining = groups.filter((g) => g.id !== grp.id);
    onSelectGroup(remaining[0]?.id || null);
    notify("Group deleted");
  };

  const leaveGroup = (grp) => {
    if (!grp) return;
    if (grp.memberIds.length <= 1 && grp.id === "grp_general") {
      notify("You are the last member in General Team");
      return;
    }
    updateAdminDB(
      (prev) => {
        const nextGroups = [];
        for (const g of prev.groups || []) {
          if (g.id !== grp.id) {
            nextGroups.push(g);
            continue;
          }
          const norm = normalizeGroup(g, prev);
          const remainingIds = norm.memberIds.filter((id) => id !== userId);
          if (remainingIds.length === 0) continue;
          let nextAdminIds = norm.adminIds.filter((id) => id !== userId && remainingIds.includes(id));
          let nextCreator = norm.createdBy;
          let nextCreatorName = norm.createdByName;
          if (norm.createdBy === userId) {
            nextCreator = nextAdminIds[0] || remainingIds[0];
            if (!nextAdminIds.includes(nextCreator)) {
              nextAdminIds = [nextCreator, ...nextAdminIds];
            }
            nextCreatorName = getMemberNamesFromIds([nextCreator], prev)[0] || "Admin";
          }
          if (nextAdminIds.length === 0) nextAdminIds = [remainingIds[0]];
          nextGroups.push(
            normalizeGroup(
              {
                ...norm,
                createdBy: nextCreator,
                createdByName: nextCreatorName,
                memberIds: remainingIds,
                adminIds: nextAdminIds,
                members: getMemberNamesFromIds(remainingIds, prev),
              },
              prev
            )
          );
        }
        return { ...prev, groups: nextGroups };
      },
      { actor: session?.name, type: "Chat", message: `Left chat group "${grp.name}".` }
    );
    setInfoOpen(false);
    const remaining = groups.filter((g) => g.id !== grp.id);
    onSelectGroup(remaining[0]?.id || null);
    notify(`You left "${grp.name}"`);
  };

  const addMemberToActive = (targetId) => {
    if (!activeGroup || !amAdmin) return;
    if (activeGroup.memberIds.includes(targetId)) return;
    const personName = directoryMap.get(targetId)?.name || "Member";
    updateGroupRecord(
      activeGroup.id,
      (norm) => ({
        ...norm,
        memberIds: [...norm.memberIds, targetId],
      }),
      `Added ${personName} to "${activeGroup.name}".`
    );
    notify(`${personName} added to group`);
  };

  const removeMemberFromActive = (targetId) => {
    if (!activeGroup || !amAdmin) return;
    if (targetId === activeGroup.createdBy) {
      notify("The group creator cannot be removed until they leave voluntarily");
      return;
    }
    const personName = directoryMap.get(targetId)?.name || "Member";
    updateGroupRecord(
      activeGroup.id,
      (norm) => ({
        ...norm,
        memberIds: norm.memberIds.filter((id) => id !== targetId),
        adminIds: norm.adminIds.filter((id) => id !== targetId),
      }),
      `Removed ${personName} from "${activeGroup.name}".`
    );
    notify(`${personName} removed`);
  };

  const toggleAdminRole = (targetId) => {
    if (!activeGroup || !amAdmin) return;
    if (targetId === activeGroup.createdBy) {
      notify("The group creator is always a group admin");
      return;
    }
    const currentlyAdmin = activeGroup.adminIds.includes(targetId);
    const personName = directoryMap.get(targetId)?.name || "Member";
    updateGroupRecord(
      activeGroup.id,
      (norm) => ({
        ...norm,
        adminIds: currentlyAdmin
          ? norm.adminIds.filter((id) => id !== targetId)
          : [...norm.adminIds, targetId],
      }),
      `${currentlyAdmin ? "Removed admin role from" : "Promoted"} ${personName} in "${activeGroup.name}".`
    );
    notify(
      currentlyAdmin
        ? `${personName} is no longer a group admin`
        : `${personName} is now a group admin`
    );
  };

  const toggleOnlyAdmins = () => {
    if (!activeGroup || !amAdmin) return;
    const nextVal = !activeGroup.onlyAdminsCanMessage;
    updateGroupRecord(
      activeGroup.id,
      (norm) => ({ ...norm, onlyAdminsCanMessage: nextVal }),
      `${nextVal ? "Enabled" : "Disabled"} admin-only messaging in "${activeGroup.name}".`
    );
    notify(
      nextVal
        ? "Only group admins can send messages now"
        : "All group members can send messages now"
    );
  };

  const toggleCreateMember = (id) => {
    if (id === userId) return; // Creator is always included
    setGrpForm((prev) => ({
      ...prev,
      memberIds: prev.memberIds.includes(id)
        ? prev.memberIds.filter((m) => m !== id)
        : [...prev.memberIds, id],
    }));
  };

  const nonMembers = activeGroup
    ? directory.filter((p) => !activeGroup.memberIds.includes(p.id))
    : [];

  const startDirectMessage = (person) => {
    if (!canStartDm || !person || person.id === userId) return;
    const dmId = makeDmGroupId(userId, person.id);
    const existing = dmThreads.find((g) => g.id === dmId);
    if (existing) {
      if (existing.id !== selectedId) {
        clearPendingFiles();
        exitSelectMode();
      }
      onSelectGroup(existing.id);
      setDmModalOpen(false);
      setDmSearch("");
      return;
    }

    const dmMemberIds = [userId, person.id];
    updateAdminDB(
      (prev) => ({
        ...prev,
        groups: [
          {
            id: dmId,
            type: "dm",
            name: `${session?.name || "Admin"} & ${person.name}`,
            description: "Private 1-on-1 conversation",
            createdBy: userId,
            createdByName: session?.name || "Admin",
            adminIds: [userId],
            memberIds: dmMemberIds,
            members: getMemberNamesFromIds(dmMemberIds, prev),
            avatar: "",
            onlyAdminsCanMessage: false,
            createdAt: new Date().toISOString(),
          },
          ...(prev.groups || []),
        ],
      }),
      {
        actor: session?.name,
        type: "Chat",
        message: `Started private direct message with ${person.name}.`,
      }
    );
    clearPendingFiles();
    exitSelectMode();
    onSelectGroup(dmId);
    setDmModalOpen(false);
    setDmSearch("");
    notify(`Direct chat opened with ${person.name}`);
  };

  const dmCandidates = directory.filter((p) => {
    if (p.id === userId) return false;
    const q = dmSearch.trim().toLowerCase();
    if (!q) return true;
    return [p.name, p.role, p.userType].filter(Boolean).join(" ").toLowerCase().includes(q);
  });

  return (
    <div className="swld-chat-shell">
      {/* Left groups & direct messages list */}
      <div className="swld-chat-list">
        <div style={{ padding: 14, borderBottom: "1px solid var(--d-border)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 7, minWidth: 0 }}>
            <strong style={{ fontSize: 13.5, color: "var(--d-heading)" }}>Chats</strong>
            <span
              title="Messages sync automatically in real time"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                fontSize: 10,
                fontWeight: 700,
                color: "var(--d-subtle)",
                letterSpacing: "0.02em",
              }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  background: "#10b981",
                  display: "inline-block",
                }}
              />
              Live
            </span>
          </div>
          <div style={{ display: "flex", gap: 5 }}>
            {canStartDm && (
              <button
                type="button"
                className="swld-btn swld-btn-ghost swld-btn-sm"
                style={{ padding: "5px 8px", fontSize: 11.5 }}
                onClick={() => {
                  setDmSearch("");
                  setDmModalOpen(true);
                }}
                title="Start private 1-on-1 chat (Admin / HR only)"
              >
                <MessageSquarePlus size={13} /> DM
              </button>
            )}
            <button
              type="button"
              className="swld-btn swld-btn-primary swld-btn-sm"
              style={{ padding: "5px 9px", fontSize: 11.5 }}
              onClick={() => {
                setGrpForm({
                  name: "",
                  description: "",
                  avatar: "",
                  onlyAdminsCanMessage: false,
                  memberIds: [userId],
                });
                setNewOpen(true);
              }}
            >
              <Plus size={13} /> Group
            </button>
          </div>
        </div>
        <div style={{ flex: 1, overflowY: "auto" }}>
          <div style={{ padding: "10px 14px 4px", fontSize: 10.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--d-subtle)" }}>
            Groups ({groups.length})
          </div>
          {groups.length === 0 ? (
            <div style={{ padding: "10px 14px 14px", fontSize: 12, color: "var(--d-subtle)" }}>
              No groups yet.
            </div>
          ) : (
            groups.map((grp) => {
              const count = (db.messages || []).filter((m) => m.groupId === grp.id).length;
              return (
                <button
                  key={grp.id}
                  type="button"
                  className={`swld-chat-group-btn ${grp.id === selectedId ? "active" : ""}`}
                  onClick={() => {
                    if (grp.id !== selectedId) {
                      clearPendingFiles();
                      exitSelectMode();
                    }
                    onSelectGroup(grp.id);
                    setInfoOpen(false);
                  }}
                >
                  <GroupAvatar group={grp} size={34} />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                      <span style={{ fontWeight: 700, fontSize: 13, color: "var(--d-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {grp.name}
                      </span>
                      {grp.onlyAdminsCanMessage && (
                        <Lock size={11} style={{ color: "var(--d-warn)", flexShrink: 0 }} title="Only admins can message" />
                      )}
                    </div>
                    <div style={{ fontSize: 11, color: "var(--d-subtle)" }}>
                      {grp.memberIds.length} members · {count} msgs
                    </div>
                  </div>
                </button>
              );
            })
          )}

          {(dmThreads.length > 0 || canStartDm) && (
            <>
              <div style={{ padding: "14px 14px 4px", fontSize: 10.5, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--d-subtle)", borderTop: "1px solid var(--d-border)", marginTop: 6 }}>
                Direct Messages ({dmThreads.length})
              </div>
              {dmThreads.length === 0 ? (
                <div style={{ padding: "8px 14px 16px", fontSize: 12, color: "var(--d-subtle)" }}>
                  Click <strong>DM</strong> above to chat privately with any team member.
                </div>
              ) : (
                dmThreads.map((dm) => {
                  const other = getDmOtherPerson(dm, userId, db);
                  const count = (db.messages || []).filter((m) => m.groupId === dm.id).length;
                  return (
                    <button
                      key={dm.id}
                      type="button"
                      className={`swld-chat-group-btn ${dm.id === selectedId ? "active" : ""}`}
                      onClick={() => {
                        if (dm.id !== selectedId) {
                          clearPendingFiles();
                          exitSelectMode();
                        }
                        onSelectGroup(dm.id);
                        setInfoOpen(false);
                      }}
                    >
                      <span className="swld-avatar sm" style={{ width: 34, height: 34, flexShrink: 0, overflow: "hidden" }}>
                        {other.photo ? (
                          <img src={other.photo} alt={other.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        ) : (
                          getInitials(other.name)
                        )}
                      </span>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontWeight: 700, fontSize: 13, color: "var(--d-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {other.name}
                        </div>
                        <div style={{ fontSize: 11, color: "var(--d-subtle)" }}>
                          Direct · {count} msgs
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </>
          )}
        </div>
      </div>

      {/* Right active conversation */}
      <div className="swld-chat-main">
        {activeGroup ? (
          <>
            <div style={{ padding: "10px 16px", borderBottom: "1px solid var(--d-border)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, background: "var(--d-bg-elev)" }}>
              {activeIsDm && activeDmPerson ? (
                <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0, flex: 1 }}>
                  <span className="swld-avatar sm" style={{ width: 38, height: 38, flexShrink: 0, overflow: "hidden" }}>
                    {activeDmPerson.photo ? (
                      <img src={activeDmPerson.photo} alt={activeDmPerson.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    ) : (
                      getInitials(activeDmPerson.name)
                    )}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 800, color: "var(--d-heading)", fontSize: 15, display: "flex", alignItems: "center", gap: 6 }}>
                      <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {activeDmPerson.name}
                      </span>
                      <span className="swld-badge swld-badge-info" style={{ fontSize: 10, padding: "2px 7px" }}>
                        Private DM
                      </span>
                    </div>
                    <div style={{ fontSize: 11.5, color: "var(--d-subtle)" }}>
                      {activeDmPerson.role}
                    </div>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setInfoOpen(true)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    background: "transparent",
                    border: "none",
                    padding: 0,
                    cursor: "pointer",
                    textAlign: "left",
                    minWidth: 0,
                    flex: 1,
                  }}
                  title="View group info & manage members"
                >
                  <GroupAvatar group={activeGroup} size={38} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 800, color: "var(--d-heading)", fontSize: 15, display: "flex", alignItems: "center", gap: 6 }}>
                      <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {activeGroup.name}
                      </span>
                      {activeGroup.onlyAdminsCanMessage && (
                        <span className="swld-badge swld-badge-warn" style={{ fontSize: 10, padding: "2px 7px" }}>
                          <Lock size={10} /> Admins Only
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 11.5, color: "var(--d-subtle)", display: "flex", alignItems: "center", gap: 5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      <Users size={11} />
                      <span>{activeGroup.members.join(", ")}</span>
                    </div>
                  </div>
                </button>
              )}

              <div style={{ display: "flex", gap: 6, flexShrink: 0, alignItems: "center" }}>
                {groupMessages.length > 0 && (
                  <button
                    type="button"
                    className={`swld-btn swld-btn-sm ${selectMode ? "swld-btn-primary" : "swld-btn-ghost"}`}
                    onClick={() => (selectMode ? exitSelectMode() : setSelectMode(true))}
                    title="Select multiple messages to delete"
                  >
                    <CheckSquare size={13} /> {selectMode ? "Done" : "Select"}
                  </button>
                )}
                {!activeIsDm && (
                  <button
                    type="button"
                    className="swld-btn swld-btn-ghost swld-btn-sm"
                    onClick={() => setInfoOpen(true)}
                    title="Group info & settings"
                  >
                    <Settings size={13} /> Info
                  </button>
                )}
                {amAdmin && activeGroup.id !== "grp_general" && (amCreator || !activeGroup.memberIds.includes(activeGroup.createdBy) || session?.userType === "admin") && (
                  <button
                    type="button"
                    className="swld-btn swld-btn-danger swld-btn-sm"
                    onClick={() => deleteGroup(activeGroup)}
                    title={activeIsDm ? "Delete direct chat" : "Delete group"}
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            </div>

            {selectMode && (
              <div
                style={{
                  padding: "8px 16px",
                  borderBottom: "1px solid var(--d-border)",
                  background: "var(--d-teal-soft)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  flexWrap: "wrap",
                  fontSize: 12.5,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <strong style={{ color: "var(--d-heading)" }}>
                    {selectedMsgIds.length} selected
                  </strong>
                  <button
                    type="button"
                    className="swld-btn swld-btn-ghost swld-btn-sm"
                    style={{ padding: "3px 8px", fontSize: 11.5 }}
                    onClick={() =>
                      setSelectedMsgIds(
                        selectedMsgIds.length === groupMessages.length
                          ? []
                          : groupMessages.map((m) => m.id)
                      )
                    }
                  >
                    {selectedMsgIds.length === groupMessages.length ? "Clear" : "Select All"}
                  </button>
                </div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    disabled={selectedMsgIds.length === 0}
                    className="swld-btn swld-btn-ghost swld-btn-sm"
                    onClick={() => deleteMessagesForMe(selectedMsgIds)}
                  >
                    <Trash2 size={12} /> Delete for Me
                  </button>
                  {allSelectedCanUnsend && (
                    <button
                      type="button"
                      className="swld-btn swld-btn-danger swld-btn-sm"
                      onClick={() => deleteMessagesForEveryone(selectedMsgIds)}
                    >
                      <Trash2 size={12} /> Delete for Everyone
                    </button>
                  )}
                  <button
                    type="button"
                    className="swld-btn swld-btn-ghost swld-btn-sm"
                    onClick={exitSelectMode}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            <div className="swld-chat-messages" ref={messagesBoxRef}>
              {groupMessages.length === 0 ? (
                <div style={{ margin: "auto", color: "var(--d-subtle)", fontSize: 13 }}>
                  No messages yet. Start the discussion!
                </div>
              ) : (
                groupMessages.map((msg) => {
                  const mine = msg.senderId ? msg.senderId === userId : msg.sender === session?.name;
                  const attachments = Array.isArray(msg.attachments) ? msg.attachments : [];
                  const isSelected = selectedMsgIds.includes(msg.id);
                  const deletedLabel = msg.deletedById === userId
                    ? "You deleted this message"
                    : msg.deletedByName && msg.deletedByName !== msg.sender
                    ? `Deleted by ${msg.deletedByName}`
                    : "This message was deleted";

                  return (
                    <div
                      key={msg.id}
                      className={`swld-msg ${mine ? "mine" : ""}`}
                      onClick={selectMode ? () => toggleSelectMsg(msg.id) : undefined}
                      style={{
                        cursor: selectMode ? "pointer" : "default",
                        outline: isSelected ? "2px solid var(--d-teal)" : "none",
                        outlineOffset: 2,
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 4 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 7, minWidth: 0 }}>
                          {selectMode && (
                            <span style={{ color: isSelected ? "var(--d-teal-text)" : "var(--d-muted)", display: "inline-flex" }}>
                              {isSelected ? <CheckSquare size={14} /> : <Square size={14} />}
                            </span>
                          )}
                          <span className="swld-avatar sm" style={{ width: 22, height: 22, fontSize: 9 }}>
                            {getInitials(msg.sender)}
                          </span>
                          <strong style={{ fontSize: 12, color: "var(--d-heading)" }}>{msg.sender}</strong>
                          <span style={{ fontSize: 10.5, color: "var(--d-subtle)" }}>{formatTime(msg.createdAt)}</span>
                          {msg.tag && !msg.deletedForEveryone && (
                            <span className={`swld-badge ${msg.tag === "Urgent" ? "swld-badge-danger" : "swld-badge-teal"}`}>
                              {msg.tag}
                            </span>
                          )}
                        </div>
                        {!selectMode && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteTargetIds([msg.id]);
                            }}
                            title="Delete / Unsend message"
                            aria-label="Delete message"
                            style={{
                              border: "none",
                              background: "transparent",
                              color: "var(--d-subtle)",
                              cursor: "pointer",
                              padding: 2,
                              display: "inline-flex",
                              borderRadius: 6,
                              opacity: 0.72,
                            }}
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </div>

                      {msg.deletedForEveryone ? (
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 6,
                            fontSize: 12.5,
                            fontStyle: "italic",
                            color: "var(--d-muted)",
                            padding: "2px 0",
                          }}
                        >
                          <Ban size={12} /> {deletedLabel}
                        </div>
                      ) : (
                        <>
                          {attachments.length > 0 && (
                            <div style={{ display: "grid", gap: 8, marginBottom: msg.text ? 6 : 0 }}>
                              {attachments.map((att) => {
                                if (att.kind === "image") {
                                  const viewUrl = att.url || `/api/chat/files/${att.id}`;
                                  const dlUrl = `${viewUrl}?download=1`;
                                  const isLoaded = autoDownload || loadedFileIds.has(att.id);

                                  if (!isLoaded) {
                                    return (
                                      <div
                                        key={att.id}
                                        onClick={(e) => e.stopPropagation()}
                                        style={{
                                          display: "flex",
                                          alignItems: "center",
                                          gap: 10,
                                          padding: "10px 12px",
                                          borderRadius: 10,
                                          background: "var(--d-bg-elev)",
                                          border: "1px dashed var(--d-border)",
                                          minWidth: 220,
                                          maxWidth: 320,
                                        }}
                                      >
                                        <div
                                          style={{
                                            width: 40,
                                            height: 40,
                                            borderRadius: 8,
                                            background: "var(--d-teal-soft)",
                                            color: "var(--d-teal-text)",
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            flexShrink: 0,
                                          }}
                                        >
                                          <ImageIcon size={18} />
                                        </div>
                                        <div style={{ minWidth: 0, flex: 1 }}>
                                          <div
                                            style={{
                                              fontSize: 12.5,
                                              fontWeight: 700,
                                              color: "var(--d-heading)",
                                              whiteSpace: "nowrap",
                                              overflow: "hidden",
                                              textOverflow: "ellipsis",
                                            }}
                                            title={att.name}
                                          >
                                            {att.name}
                                          </div>
                                          <div style={{ fontSize: 11, color: "var(--d-subtle)" }}>
                                            Image · {formatFileSize(att.size)}
                                          </div>
                                        </div>
                                        <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
                                          <button
                                            type="button"
                                            className="swld-btn swld-btn-primary swld-btn-sm"
                                            style={{ padding: "5px 8px", fontSize: 11 }}
                                            onClick={() => markFileLoaded(att.id)}
                                            title="Load & view image"
                                          >
                                            <Eye size={12} /> View
                                          </button>
                                          <a
                                            href={dlUrl}
                                            download={att.name}
                                            className="swld-btn swld-btn-ghost swld-btn-sm"
                                            style={{ padding: "5px 7px", textDecoration: "none" }}
                                            title="Download image"
                                          >
                                            <Download size={12} />
                                          </a>
                                        </div>
                                      </div>
                                    );
                                  }

                                  return (
                                    <div
                                      key={att.id}
                                      onClick={(e) => e.stopPropagation()}
                                      style={{
                                        position: "relative",
                                        borderRadius: 10,
                                        overflow: "hidden",
                                        border: "1px solid var(--d-border)",
                                        background: "var(--d-bg-elev)",
                                      }}
                                    >
                                      <img
                                        src={viewUrl}
                                        alt={att.name || "Image attachment"}
                                        onClick={() =>
                                          setLightboxImg({
                                            url: viewUrl,
                                            name: att.name,
                                            size: att.size,
                                            dlUrl,
                                          })
                                        }
                                        style={{
                                          display: "block",
                                          maxWidth: 280,
                                          maxHeight: 240,
                                          width: "100%",
                                          objectFit: "cover",
                                          cursor: "zoom-in",
                                          background: "var(--d-soft)",
                                        }}
                                      />
                                      <div
                                        style={{
                                          display: "flex",
                                          alignItems: "center",
                                          justifyContent: "space-between",
                                          gap: 8,
                                          padding: "5px 8px",
                                          borderTop: "1px solid var(--d-border)",
                                          background: "var(--d-bg-elev)",
                                          fontSize: 11,
                                        }}
                                      >
                                        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "var(--d-muted)" }}>
                                          {att.name} · {formatFileSize(att.size)}
                                        </span>
                                        <a
                                          href={dlUrl}
                                          download={att.name}
                                          className="swld-btn swld-btn-ghost swld-btn-sm"
                                          style={{ padding: "2px 7px", fontSize: 11, textDecoration: "none" }}
                                        >
                                          <Download size={11} /> Save
                                        </a>
                                      </div>
                                    </div>
                                  );
                                }

                            const badge = getFileBadge(att.name, att.mime);
                            const dlUrl = `${att.url || `/api/chat/files/${att.id}`}?download=1`;
                            return (
                              <div
                                key={att.id}
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: 10,
                                  padding: "10px 12px",
                                  borderRadius: 10,
                                  background: "var(--d-bg-elev)",
                                  border: "1px solid var(--d-border)",
                                  minWidth: 220,
                                  maxWidth: 320,
                                }}
                              >
                                <div
                                  style={{
                                    width: 38,
                                    height: 38,
                                    borderRadius: 8,
                                    background: badge.bg,
                                    color: badge.color,
                                    display: "flex",
                                    flexDirection: "column",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    fontSize: 9,
                                    fontWeight: 800,
                                    flexShrink: 0,
                                    border: `1px solid ${badge.color}22`,
                                  }}
                                >
                                  <FileText size={14} />
                                  <span>{badge.label}</span>
                                </div>
                                <div style={{ minWidth: 0, flex: 1 }}>
                                  <div
                                    style={{
                                      fontSize: 12.5,
                                      fontWeight: 700,
                                      color: "var(--d-heading)",
                                      whiteSpace: "nowrap",
                                      overflow: "hidden",
                                      textOverflow: "ellipsis",
                                    }}
                                    title={att.name}
                                  >
                                    {att.name}
                                  </div>
                                  <div style={{ fontSize: 11, color: "var(--d-subtle)" }}>
                                    {formatFileSize(att.size)}
                                  </div>
                                </div>
                                <a
                                  href={dlUrl}
                                  download={att.name}
                                  className="swld-btn swld-btn-primary swld-btn-sm"
                                  style={{ padding: "5px 9px", textDecoration: "none", flexShrink: 0 }}
                                  title="Download file"
                                >
                                  <Download size={13} />
                                </a>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {msg.text && (
                        <div style={{ fontSize: 13, lineHeight: 1.55, whiteSpace: "pre-wrap", color: "var(--d-text)" }}>
                          {msg.text}
                        </div>
                      )}
                        </>
                      )}
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} style={{ height: 1, flexShrink: 0 }} />
            </div>

            {canSend ? (
              <div style={{ borderTop: "1px solid var(--d-border)", background: "var(--d-bg-elev)" }}>
                {pendingFiles.length > 0 && (
                  <div
                    style={{
                      padding: "10px 14px",
                      borderBottom: "1px solid var(--d-border)",
                      background: "var(--d-soft)",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        marginBottom: 8,
                        fontSize: 11.5,
                        color: "var(--d-muted)",
                        fontWeight: 600,
                      }}
                    >
                      <span>
                        Preview ({pendingFiles.length}) — Add an optional caption and click Send
                      </span>
                      <button
                        type="button"
                        disabled={uploading}
                        className="swld-btn swld-btn-ghost swld-btn-sm"
                        style={{ padding: "2px 8px", fontSize: 11 }}
                        onClick={clearPendingFiles}
                      >
                        Clear all
                      </button>
                    </div>
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                      {pendingFiles.map((item) => {
                        const badge = getFileBadge(item.name, item.mime);
                        return (
                          <div
                            key={item.id}
                            style={{
                              position: "relative",
                              display: "flex",
                              alignItems: "center",
                              gap: 8,
                              padding: item.isImg ? 4 : "8px 10px",
                              paddingRight: 28,
                              borderRadius: 10,
                              background: "var(--d-bg-elev)",
                              border: "1px solid var(--d-border)",
                              maxWidth: 250,
                            }}
                          >
                            {item.isImg ? (
                              <>
                                <img
                                  src={item.previewUrl}
                                  alt={item.name}
                                  onClick={() =>
                                    setLightboxImg({
                                      url: item.previewUrl,
                                      name: item.name,
                                      dlUrl: item.previewUrl,
                                    })
                                  }
                                  style={{
                                    width: 56,
                                    height: 56,
                                    objectFit: "cover",
                                    borderRadius: 7,
                                    cursor: "zoom-in",
                                    flexShrink: 0,
                                  }}
                                />
                                <div style={{ minWidth: 0 }}>
                                  <div
                                    style={{
                                      fontSize: 12,
                                      fontWeight: 700,
                                      color: "var(--d-heading)",
                                      whiteSpace: "nowrap",
                                      overflow: "hidden",
                                      textOverflow: "ellipsis",
                                      maxWidth: 140,
                                    }}
                                    title={item.name}
                                  >
                                    {item.name}
                                  </div>
                                  <div style={{ fontSize: 10.5, color: "var(--d-subtle)" }}>
                                    Image · {formatFileSize(item.size)}
                                  </div>
                                </div>
                              </>
                            ) : (
                              <>
                                <div
                                  style={{
                                    width: 38,
                                    height: 38,
                                    borderRadius: 8,
                                    background: badge.bg,
                                    color: badge.color,
                                    display: "flex",
                                    flexDirection: "column",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    fontSize: 8.5,
                                    fontWeight: 800,
                                    flexShrink: 0,
                                    border: `1px solid ${badge.color}22`,
                                  }}
                                >
                                  <FileText size={13} />
                                  <span>{badge.label}</span>
                                </div>
                                <div style={{ minWidth: 0 }}>
                                  <div
                                    style={{
                                      fontSize: 12,
                                      fontWeight: 700,
                                      color: "var(--d-heading)",
                                      whiteSpace: "nowrap",
                                      overflow: "hidden",
                                      textOverflow: "ellipsis",
                                      maxWidth: 150,
                                    }}
                                    title={item.name}
                                  >
                                    {item.name}
                                  </div>
                                  <div style={{ fontSize: 10.5, color: "var(--d-subtle)" }}>
                                    {formatFileSize(item.size)}
                                  </div>
                                </div>
                              </>
                            )}
                            <button
                              type="button"
                              disabled={uploading}
                              onClick={() => removePendingFile(item.id)}
                              title="Remove attachment"
                              aria-label="Remove attachment"
                              style={{
                                position: "absolute",
                                top: 5,
                                right: 5,
                                width: 18,
                                height: 18,
                                borderRadius: "50%",
                                border: "none",
                                background: "rgba(15, 23, 42, 0.72)",
                                color: "#ffffff",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                cursor: "pointer",
                                padding: 0,
                              }}
                            >
                              <X size={11} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <form
                  className="swld-chat-composer"
                  style={{ borderTop: "none" }}
                  onSubmit={sendMessage}
                >
                  <input
                    ref={imgInputRef}
                    type="file"
                    multiple
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    style={{ display: "none" }}
                    onChange={(e) => {
                      stageFiles(e.target.files, true);
                      e.target.value = "";
                    }}
                  />
                  <input
                    ref={docInputRef}
                    type="file"
                    multiple
                    accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt"
                    style={{ display: "none" }}
                    onChange={(e) => {
                      stageFiles(e.target.files, false);
                      e.target.value = "";
                    }}
                  />
                  <button
                    type="button"
                    disabled={uploading}
                    className="swld-icon-btn"
                    onClick={() => imgInputRef.current?.click()}
                    title="Attach image"
                    aria-label="Attach image"
                  >
                    <ImageIcon size={16} />
                  </button>
                  <button
                    type="button"
                    disabled={uploading}
                    className="swld-icon-btn"
                    onClick={() => docInputRef.current?.click()}
                    title="Attach PDF, Word, Excel, or PowerPoint file (max 3 MB)"
                    aria-label="Attach document"
                  >
                    <Paperclip size={16} />
                  </button>
                  <select
                    className="swld-select"
                    style={{ width: 98, padding: "9px 8px", fontSize: 12 }}
                    value={tag}
                    onChange={(e) => setTag(e.target.value)}
                  >
                    <option value="">No Tag</option>
                    <option value="Update">Update</option>
                    <option value="Task">Task</option>
                    <option value="Urgent">Urgent</option>
                  </select>
                  <input
                    className="swld-input"
                    disabled={uploading}
                    placeholder={
                      uploading
                        ? "Uploading & sending..."
                        : pendingFiles.length > 0
                        ? "Add a caption (optional)..."
                        : `Message ${activeGroup.name}...`
                    }
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                  />
                  <button
                    type="submit"
                    disabled={uploading || (!text.trim() && pendingFiles.length === 0)}
                    className="swld-btn swld-btn-primary"
                  >
                    <Send size={15} /> {uploading ? "Sending..." : "Send"}
                  </button>
                </form>
              </div>
            ) : (
              <div
                style={{
                  padding: "13px 16px",
                  borderTop: "1px solid var(--d-border)",
                  background: "var(--d-bg-elev)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  fontSize: 13,
                  color: "var(--d-muted)",
                  fontWeight: 600,
                }}
              >
                <Lock size={14} style={{ color: "var(--d-warn)" }} />
                Only group admins can send messages in this group.
              </div>
            )}
          </>
        ) : (
          <div style={{ margin: "auto", color: "var(--d-subtle)", fontSize: 13.5 }}>
            Select a group or create a new group to start chatting.
          </div>
        )}
      </div>

      {/* ═══════════ MODAL: CREATE GROUP ═══════════ */}
      {newOpen && (
        <div className="swld-modal-backdrop" onClick={() => setNewOpen(false)}>
          <div className="swld-modal" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
            <div className="swld-modal-head">
              <div className="swld-modal-title">Create Team Chat Group</div>
              <button type="button" className="swld-icon-btn" onClick={() => setNewOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={createGroup}>
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                {/* Group Profile Picture */}
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <GroupAvatar group={{ name: grpForm.name, avatar: grpForm.avatar }} size={56} />
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <label className="swld-btn swld-btn-ghost swld-btn-sm" style={{ cursor: "pointer" }}>
                      <Camera size={13} /> {grpForm.avatar ? "Change Photo" : "Upload Group Photo"}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        style={{ display: "none" }}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleGroupAvatarPick(f, (avatar) => setGrpForm((p) => ({ ...p, avatar })));
                          e.target.value = "";
                        }}
                      />
                    </label>
                    {grpForm.avatar && (
                      <button
                        type="button"
                        className="swld-btn swld-btn-danger swld-btn-sm"
                        onClick={() => setGrpForm((p) => ({ ...p, avatar: "" }))}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>

                <div className="swld-field">
                  <label className="swld-label">Group Name *</label>
                  <input
                    className="swld-input"
                    required
                    placeholder="e.g. Patna School Client"
                    value={grpForm.name}
                    onChange={(e) => setGrpForm({ ...grpForm, name: e.target.value })}
                  />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Description</label>
                  <input
                    className="swld-input"
                    placeholder="What is this group about?"
                    value={grpForm.description}
                    onChange={(e) => setGrpForm({ ...grpForm, description: e.target.value })}
                  />
                </div>

                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                    padding: "10px 12px",
                    borderRadius: 10,
                    border: "1px solid var(--d-border)",
                    cursor: "pointer",
                  }}
                >
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: "var(--d-heading)" }}>
                      Only admins can send messages
                    </div>
                    <div style={{ fontSize: 11.5, color: "var(--d-muted)" }}>
                      When enabled, regular members can only read and download files.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={grpForm.onlyAdminsCanMessage}
                    onChange={(e) =>
                      setGrpForm((p) => ({ ...p, onlyAdminsCanMessage: e.target.checked }))
                    }
                    style={{ width: 17, height: 17, accentColor: "var(--d-teal)" }}
                  />
                </label>

                <div className="swld-field">
                  <label className="swld-label">Select Members</label>
                  <div className="swld-perm-grid">
                    {directory.map((person) => {
                      const isMe = person.id === userId;
                      return (
                        <label key={person.id} className="swld-perm-chip">
                          <input
                            type="checkbox"
                            checked={isMe || grpForm.memberIds.includes(person.id)}
                            disabled={isMe}
                            onChange={() => toggleCreateMember(person.id)}
                          />
                          <span>
                            {person.name}
                            {isMe ? " (You)" : ""}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
              <div className="swld-modal-foot">
                <button type="button" className="swld-btn swld-btn-ghost" onClick={() => setNewOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="swld-btn swld-btn-primary">
                  Create Group
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ═══════════ MODAL: GROUP INFO & ADMIN MANAGEMENT ═══════════ */}
      {infoOpen && activeGroup && (
        <div className="swld-modal-backdrop" onClick={() => { setInfoOpen(false); setAddMemberOpen(false); }}>
          <div className="swld-modal" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
            <div className="swld-modal-head">
              <div className="swld-modal-title">Group Info &amp; Members</div>
              <button type="button" className="swld-icon-btn" onClick={() => { setInfoOpen(false); setAddMemberOpen(false); }}>
                <X size={16} />
              </button>
            </div>

            <div style={{ display: "grid", gap: 16 }}>
              {/* Profile Header */}
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <div style={{ position: "relative" }}>
                  <GroupAvatar group={activeGroup} size={64} />
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: 18, fontWeight: 800, color: "var(--d-heading)" }}>
                    {activeGroup.name}
                  </div>
                  {activeGroup.description && (
                    <div style={{ fontSize: 12.5, color: "var(--d-muted)", marginTop: 2 }}>
                      {activeGroup.description}
                    </div>
                  )}
                  <div style={{ fontSize: 11.5, color: "var(--d-subtle)", marginTop: 4 }}>
                    Created by <strong>{activeGroup.createdByName}</strong> · {activeGroup.memberIds.length} members
                  </div>
                  {amAdmin && (
                    <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
                      <label className="swld-btn swld-btn-ghost swld-btn-sm" style={{ cursor: "pointer" }}>
                        <Camera size={12} /> {activeGroup.avatar ? "Change Photo" : "Set Photo"}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          style={{ display: "none" }}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) {
                              handleGroupAvatarPick(f, (avatar) => {
                                updateGroupRecord(
                                  activeGroup.id,
                                  (norm) => ({ ...norm, avatar }),
                                  `Updated profile picture for "${activeGroup.name}".`
                                );
                                notify("Group photo updated!");
                              });
                            }
                            e.target.value = "";
                          }}
                        />
                      </label>
                      {activeGroup.avatar && (
                        <button
                          type="button"
                          className="swld-btn swld-btn-danger swld-btn-sm"
                          onClick={() => {
                            updateGroupRecord(
                              activeGroup.id,
                              (norm) => ({ ...norm, avatar: "" }),
                              `Removed profile picture from "${activeGroup.name}".`
                            );
                            notify("Group photo removed");
                          }}
                        >
                          Remove Photo
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Admin-Only Messaging Toggle */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  padding: "12px 14px",
                  borderRadius: 10,
                  border: "1px solid var(--d-border)",
                  background: "var(--d-soft)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <Lock size={16} style={{ color: activeGroup.onlyAdminsCanMessage ? "#d97706" : "var(--d-muted)" }} />
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: "var(--d-heading)" }}>
                      Only admins can send messages
                    </div>
                    <div style={{ fontSize: 11.5, color: "var(--d-muted)" }}>
                      {activeGroup.onlyAdminsCanMessage
                        ? "ON — Regular members can only read and download files."
                        : "OFF — All group members can send messages and files."}
                    </div>
                  </div>
                </div>
                {amAdmin ? (
                  <button
                    type="button"
                    className={`swld-btn swld-btn-sm ${activeGroup.onlyAdminsCanMessage ? "swld-btn-primary" : "swld-btn-ghost"}`}
                    onClick={toggleOnlyAdmins}
                    style={activeGroup.onlyAdminsCanMessage ? { background: "#d97706", borderColor: "#d97706" } : undefined}
                  >
                    {activeGroup.onlyAdminsCanMessage ? "ON" : "OFF"}
                  </button>
                ) : (
                  <span className={`swld-badge ${activeGroup.onlyAdminsCanMessage ? "swld-badge-warn" : "swld-badge-neutral"}`}>
                    {activeGroup.onlyAdminsCanMessage ? "ON" : "OFF"}
                  </span>
                )}
              </div>

              {/* Auto-Download Toggle (per user preference) */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  padding: "12px 14px",
                  borderRadius: 10,
                  border: "1px solid var(--d-border)",
                  background: "var(--d-soft)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <Download size={16} style={{ color: autoDownload ? "var(--d-teal-text)" : "var(--d-muted)" }} />
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: "var(--d-heading)" }}>
                      Auto-download images
                    </div>
                    <div style={{ fontSize: 11.5, color: "var(--d-muted)" }}>
                      {autoDownload
                        ? "ON — Images load automatically when opening chat."
                        : "OFF — Images only load when you tap View or Download."}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className={`swld-btn swld-btn-sm ${autoDownload ? "swld-btn-primary" : "swld-btn-ghost"}`}
                  onClick={toggleAutoDownload}
                >
                  {autoDownload ? "ON" : "OFF"}
                </button>
              </div>

              {/* Members Section */}
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <div style={{ fontSize: 12.5, fontWeight: 800, color: "var(--d-heading)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                    Members ({activeGroup.memberIds.length})
                  </div>
                  {amAdmin && nonMembers.length > 0 && (
                    <button
                      type="button"
                      className="swld-btn swld-btn-primary swld-btn-sm"
                      onClick={() => setAddMemberOpen((v) => !v)}
                    >
                      <UserPlus size={13} /> {addMemberOpen ? "Done" : "Add Member"}
                    </button>
                  )}
                </div>

                {amAdmin && addMemberOpen && nonMembers.length > 0 && (
                  <div
                    style={{
                      marginBottom: 10,
                      padding: 10,
                      borderRadius: 10,
                      border: "1px dashed var(--d-teal)",
                      background: "var(--d-teal-soft)",
                      display: "flex",
                      flexWrap: "wrap",
                      gap: 6,
                    }}
                  >
                    {nonMembers.map((person) => (
                      <button
                        key={person.id}
                        type="button"
                        className="swld-btn swld-btn-ghost swld-btn-sm"
                        onClick={() => addMemberToActive(person.id)}
                      >
                        <Plus size={12} /> {person.name}
                      </button>
                    ))}
                  </div>
                )}

                <div style={{ display: "grid", gap: 6, maxHeight: 240, overflowY: "auto" }}>
                  {activeGroup.memberIds.map((mid) => {
                    const person = directoryMap.get(mid) || {
                      id: mid,
                      name: activeGroup.createdBy === mid ? activeGroup.createdByName : "Member",
                      role: "Member",
                    };
                    const isCreatorMember = mid === activeGroup.createdBy;
                    const isAdminMember = isCreatorMember || activeGroup.adminIds.includes(mid);
                    const isMe = mid === userId;
                    return (
                      <div
                        key={mid}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 10,
                          padding: "8px 10px",
                          borderRadius: 10,
                          border: "1px solid var(--d-border)",
                          background: "var(--d-bg-elev)",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: 9, minWidth: 0 }}>
                          <span className="swld-avatar sm" style={{ width: 32, height: 32, fontSize: 11 }}>
                            {person.photo ? <img src={person.photo} alt={person.name} /> : getInitials(person.name)}
                          </span>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
                              <strong style={{ fontSize: 13, color: "var(--d-heading)" }}>
                                {person.name}{isMe ? " (You)" : ""}
                              </strong>
                              {isCreatorMember && (
                                <span className="swld-badge swld-badge-teal" style={{ fontSize: 10, padding: "2px 6px" }}>
                                  <Crown size={10} /> Creator
                                </span>
                              )}
                              {!isCreatorMember && isAdminMember && (
                                <span className="swld-badge swld-badge-info" style={{ fontSize: 10, padding: "2px 6px" }}>
                                  <Shield size={10} /> Admin
                                </span>
                              )}
                            </div>
                            <div style={{ fontSize: 11, color: "var(--d-subtle)" }}>{person.role}</div>
                          </div>
                        </div>

                        {amAdmin && !isCreatorMember && !isMe && (
                          <div style={{ display: "flex", gap: 5, flexShrink: 0 }}>
                            <button
                              type="button"
                              className="swld-btn swld-btn-ghost swld-btn-sm"
                              onClick={() => toggleAdminRole(mid)}
                              title={isAdminMember ? "Remove group admin" : "Make group admin"}
                            >
                              {isAdminMember ? <ShieldOff size={12} /> : <ShieldCheck size={12} />}
                              {isAdminMember ? "Demote" : "Make Admin"}
                            </button>
                            <button
                              type="button"
                              className="swld-btn swld-btn-danger swld-btn-sm"
                              onClick={() => removeMemberFromActive(mid)}
                              title="Remove from group"
                            >
                              <UserMinus size={12} />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Footer Actions */}
              <div className="swld-modal-foot" style={{ justifyContent: "space-between", paddingTop: 12 }}>
                <button
                  type="button"
                  className="swld-btn swld-btn-danger swld-btn-sm"
                  onClick={() => leaveGroup(activeGroup)}
                >
                  <LogOut size={13} /> Leave Group
                </button>
                <div style={{ display: "flex", gap: 8 }}>
                  {amAdmin && activeGroup.id !== "grp_general" && (amCreator || !activeGroup.memberIds.includes(activeGroup.createdBy) || session?.userType === "admin") && (
                    <button
                      type="button"
                      className="swld-btn swld-btn-danger swld-btn-sm"
                      onClick={() => deleteGroup(activeGroup)}
                    >
                      <Trash2 size={13} /> Delete Group
                    </button>
                  )}
                  <button
                    type="button"
                    className="swld-btn swld-btn-ghost swld-btn-sm"
                    onClick={() => { setInfoOpen(false); setAddMemberOpen(false); }}
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════ MODAL: DELETE / UNSEND MESSAGE ═══════════ */}
      {deleteTargetIds && deleteTargetMsgs.length > 0 && (
        <div className="swld-modal-backdrop" onClick={() => setDeleteTargetIds(null)}>
          <div
            className="swld-modal"
            style={{ maxWidth: 420 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="swld-modal-head">
              <div className="swld-modal-title" style={{ fontSize: 15.5 }}>
                Delete {deleteTargetMsgs.length === 1 ? "Message" : `${deleteTargetMsgs.length} Messages`}?
              </div>
              <button
                type="button"
                className="swld-icon-btn"
                onClick={() => setDeleteTargetIds(null)}
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>
            <div style={{ fontSize: 13, color: "var(--d-muted)", lineHeight: 1.55, marginBottom: 16 }}>
              {allTargetsCanUnsend
                ? isSuperAdmin || amAdmin
                  ? "As a group admin, you can remove this message for everyone or only from your own chat."
                  : "You can unsend this message for everyone within 1 minute of sending, or delete it only from your own chat."
                : "The 1-minute unsend window has expired. You can still delete this message from your own chat."}
            </div>
            <div style={{ display: "grid", gap: 8 }}>
              {allTargetsCanUnsend && (
                <button
                  type="button"
                  className="swld-btn swld-btn-danger"
                  style={{ width: "100%", justifyContent: "center" }}
                  onClick={() => deleteMessagesForEveryone(deleteTargetIds)}
                >
                  <Trash2 size={14} /> Delete for Everyone (Unsend)
                </button>
              )}
              <button
                type="button"
                className="swld-btn swld-btn-ghost"
                style={{ width: "100%", justifyContent: "center" }}
                onClick={() => deleteMessagesForMe(deleteTargetIds)}
              >
                Delete for Me
              </button>
              <button
                type="button"
                className="swld-btn swld-btn-ghost"
                style={{ width: "100%", justifyContent: "center", borderColor: "transparent" }}
                onClick={() => setDeleteTargetIds(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════ LIGHTBOX: THEME-MATCHED IMAGE PREVIEW ═══════════ */}
      {lightboxImg && (
        <div
          className="swld-modal-backdrop"
          style={{ zIndex: 2000 }}
          onClick={() => setLightboxImg(null)}
        >
          <div
            style={{
              maxWidth: "92vw",
              maxHeight: "90vh",
              width: "auto",
              background: "var(--d-bg-elev)",
              border: "1px solid var(--d-border)",
              borderRadius: 16,
              overflow: "hidden",
              boxShadow: "0 24px 60px rgba(15, 23, 42, 0.28)",
              display: "flex",
              flexDirection: "column",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 14,
                padding: "12px 16px",
                borderBottom: "1px solid var(--d-border)",
                background: "var(--d-bg-elev)",
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    fontSize: 13.5,
                    fontWeight: 800,
                    color: "var(--d-heading)",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {lightboxImg.name}
                </div>
                {lightboxImg.size ? (
                  <div style={{ fontSize: 11, color: "var(--d-subtle)" }}>
                    {formatFileSize(lightboxImg.size)}
                  </div>
                ) : null}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                <a
                  href={lightboxImg.dlUrl}
                  download={lightboxImg.name}
                  className="swld-btn swld-btn-primary swld-btn-sm"
                  style={{ textDecoration: "none" }}
                >
                  <Download size={13} /> Download
                </a>
                <button
                  type="button"
                  onClick={() => setLightboxImg(null)}
                  aria-label="Close image preview"
                  title="Close"
                  className="swld-btn swld-btn-ghost swld-btn-sm"
                  style={{ padding: "6px 8px", color: "var(--d-heading)" }}
                >
                  <X size={16} />
                </button>
              </div>
            </div>
            <div
              style={{
                padding: 16,
                background: "var(--d-soft)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                overflow: "auto",
              }}
            >
              <img
                src={lightboxImg.url}
                alt={lightboxImg.name}
                style={{
                  maxWidth: "85vw",
                  maxHeight: "74vh",
                  objectFit: "contain",
                  borderRadius: 10,
                  border: "1px solid var(--d-border)",
                  background: "var(--d-bg-elev)",
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* ═══════════ MODAL: START DIRECT MESSAGE (ADMIN / HR ONLY) ═══════════ */}
      {dmModalOpen && canStartDm && (
        <div className="swld-modal-backdrop" onClick={() => setDmModalOpen(false)}>
          <div
            className="swld-modal"
            style={{ maxWidth: 460 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="swld-modal-head">
              <div>
                <div className="swld-modal-title" style={{ fontSize: 15.5 }}>
                  Start Direct Message
                </div>
                <div style={{ fontSize: 12, color: "var(--d-muted)", marginTop: 2 }}>
                  Private 1-on-1 chat (only Admin &amp; HR can initiate direct messages).
                </div>
              </div>
              <button
                type="button"
                className="swld-icon-btn"
                onClick={() => setDmModalOpen(false)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="swld-search-wrap" style={{ marginBottom: 12 }}>
              <Search size={14} />
              <input
                className="swld-input"
                placeholder="Search employee or intern..."
                value={dmSearch}
                onChange={(e) => setDmSearch(e.target.value)}
                autoFocus
              />
            </div>

            <div style={{ display: "grid", gap: 6, maxHeight: 320, overflowY: "auto" }}>
              {dmCandidates.length === 0 ? (
                <div style={{ padding: 20, textAlign: "center", fontSize: 12.5, color: "var(--d-subtle)" }}>
                  No team members found.
                </div>
              ) : (
                dmCandidates.map((person) => {
                  const hasExisting = dmThreads.some(
                    (dm) => dm.id === makeDmGroupId(userId, person.id)
                  );
                  return (
                    <button
                      key={person.id}
                      type="button"
                      onClick={() => startDirectMessage(person)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 10,
                        padding: "9px 11px",
                        borderRadius: 10,
                        border: "1px solid var(--d-border)",
                        background: "var(--d-bg-elev)",
                        cursor: "pointer",
                        textAlign: "left",
                        width: "100%",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 9, minWidth: 0 }}>
                        <span className="swld-avatar sm" style={{ width: 34, height: 34, fontSize: 11, overflow: "hidden" }}>
                          {person.photo ? (
                            <img src={person.photo} alt={person.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                          ) : (
                            getInitials(person.name)
                          )}
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 700, fontSize: 13, color: "var(--d-heading)" }}>
                            {person.name}
                          </div>
                          <div style={{ fontSize: 11, color: "var(--d-subtle)" }}>
                            {person.role}
                          </div>
                        </div>
                      </div>
                      <span className="swld-badge swld-badge-neutral" style={{ fontSize: 10.5 }}>
                        {hasExisting ? "Open Chat" : "Message"}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

