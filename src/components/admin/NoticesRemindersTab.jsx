"use client";

import React, { useMemo, useState } from "react";
import {
  Plus,
  Pin,
  Trash2,
  BellRing,
  CheckCircle2,
  Circle,
  Clock,
  Search,
  Users,
  UserCheck,
  AlertTriangle,
  Volume2,
  VolumeX,
  CheckCheck,
  X,
  Lock,
} from "lucide-react";
import {
  flushAdminPatchNow,
  formatDate,
  formatTime,
  getInitials,
  markNoticesReadOnServer,
  todayISO,
  uid,
  updateAdminDB,
} from "@/lib/admin-store";
import { getDirectoryPeople } from "@/lib/chat-utils";
import {
  canPostNotices,
  isNoticeReadByUser,
  isNoticeTargetedToSpecificPeople,
  isNoticeVisibleToUser,
  isUrgentNotice,
  isNoticeSoundEnabled,
  playNoticeTone,
  setNoticeSoundEnabled,
} from "@/lib/notice-utils";

export function NoticesTab({ db, session, notify }) {
  const userId = session?.id || "super_admin";
  const canPost = useMemo(() => canPostNotices(session, db), [session, db]);
  const directory = useMemo(() => getDirectoryPeople(db), [db]);

  const [form, setForm] = useState({
    title: "",
    category: "General",
    audience: "All",
    pinned: false,
    body: "",
    targetUserIds: [],
  });
  const [recipientSearch, setRecipientSearch] = useState("");
  const [viewFilter, setViewFilter] = useState("All");
  const [soundOn, setSoundOn] = useState(() => isNoticeSoundEnabled());

  const visibleNotices = useMemo(() => {
    return (db.notices || []).filter((n) => isNoticeVisibleToUser(n, session, db));
  }, [db, session]);

  const unreadCount = useMemo(() => {
    return visibleNotices.filter((n) => !isNoticeReadByUser(n, userId)).length;
  }, [visibleNotices, userId]);

  const sorted = useMemo(() => {
    const filtered =
      viewFilter === "Unread"
        ? visibleNotices.filter((n) => !isNoticeReadByUser(n, userId))
        : viewFilter === "Urgent"
        ? visibleNotices.filter((n) => isUrgentNotice(n))
        : visibleNotices;
    return [...filtered].sort((a, b) => {
      if (Number(Boolean(b.pinned)) !== Number(Boolean(a.pinned))) {
        return Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
      }
      return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
    });
  }, [visibleNotices, viewFilter, userId]);

  const searchablePeople = useMemo(() => {
    const q = recipientSearch.trim().toLowerCase();
    return directory.filter((p) => {
      if (!q) return true;
      return [p.name, p.role, p.userType, p.id]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [directory, recipientSearch]);

  const directoryMap = useMemo(
    () => new Map(directory.map((p) => [p.id, p])),
    [directory]
  );

  const toggleRecipient = (personId) => {
    setForm((prev) => {
      const exists = prev.targetUserIds.includes(personId);
      return {
        ...prev,
        targetUserIds: exists
          ? prev.targetUserIds.filter((id) => id !== personId)
          : [...prev.targetUserIds, personId],
      };
    });
  };

  const toggleSound = () => {
    setSoundOn((prev) => {
      const next = !prev;
      setNoticeSoundEnabled(next);
      if (next) playNoticeTone({ urgent: false, force: true });
      notify(next ? "Notice sound alerts enabled" : "Notice sound alerts muted");
      return next;
    });
  };

  const handlePost = (e) => {
    e.preventDefault();
    if (!canPost) {
      notify("You do not have permission to post notices.");
      return;
    }
    if (!form.title.trim() || !form.body.trim()) return;
    if (form.audience === "Specific People" && form.targetUserIds.length === 0) {
      notify("Please select at least one recipient.");
      return;
    }

    const targetNames =
      form.audience === "Specific People"
        ? form.targetUserIds
            .map((id) => directoryMap.get(id)?.name)
            .filter(Boolean)
        : [];

    const newNotice = {
      id: uid("not"),
      title: form.title.trim(),
      category: form.category,
      audience: form.audience,
      targetUserIds: form.audience === "Specific People" ? form.targetUserIds : [],
      targetNames,
      urgent: form.category === "Urgent",
      pinned: Boolean(form.pinned),
      body: form.body.trim(),
      authorId: userId,
      author: session?.name || "Super Admin",
      readByIds: [userId],
      createdAt: new Date().toISOString(),
    };

    updateAdminDB(
      (prev) => ({
        ...prev,
        notices: [newNotice, ...(prev.notices || [])],
      }),
      {
        actor: session?.name,
        type: "Notice",
        message:
          form.audience === "Specific People"
            ? `Sent ${form.category.toLowerCase()} notice "${newNotice.title}" to ${targetNames.join(", ")}.`
            : `Posted notice "${newNotice.title}" (${form.audience}).`,
      }
    );
    flushAdminPatchNow();

    setForm({
      title: "",
      category: "General",
      audience: "All",
      pinned: false,
      body: "",
      targetUserIds: [],
    });
    setRecipientSearch("");
    notify(
      form.category === "Urgent"
        ? "Urgent notice sent with popup alert!"
        : "Notice published!"
    );
  };

  const togglePin = (id) => {
    if (!canPost) return;
    updateAdminDB((prev) => ({
      ...prev,
      notices: (prev.notices || []).map((n) =>
        n.id === id ? { ...n, pinned: !n.pinned } : n
      ),
    }));
    flushAdminPatchNow();
  };

  const remove = (id) => {
    if (!canPost) return;
    updateAdminDB((prev) => ({
      ...prev,
      notices: (prev.notices || []).filter((n) => n.id !== id),
    }));
    flushAdminPatchNow();
    notify("Notice removed");
  };

  const markAllRead = () => {
    if (unreadCount === 0) return;
    markNoticesReadOnServer([], { all: true });
    notify("All notices marked as read");
  };

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: canPost ? "minmax(320px, 410px) minmax(0, 1fr)" : "minmax(0, 1fr)",
        gap: 18,
        alignItems: "start",
      }}
    >
      {canPost && (
        <div className="swld-card" style={{ position: "sticky", top: 82 }}>
          <div className="swld-card-head">
            <div>
              <div className="swld-card-title">Post New Notice</div>
              <div className="swld-card-sub">
                Send to everyone or search and target specific team members.
              </div>
            </div>
          </div>
          <form onSubmit={handlePost} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div className="swld-field">
              <label className="swld-label">Title *</label>
              <input
                className="swld-input"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Office closed on Friday"
              />
            </div>

            <div className="swld-form-grid">
              <div className="swld-field">
                <label className="swld-label">Category</label>
                <select
                  className="swld-select"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  <option>General</option>
                  <option>Urgent</option>
                  <option>Holiday</option>
                  <option>Policy</option>
                  <option>Event</option>
                </select>
              </div>
              <div className="swld-field">
                <label className="swld-label">Audience</label>
                <select
                  className="swld-select"
                  value={form.audience}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      audience: e.target.value,
                      targetUserIds: e.target.value === "Specific People" ? form.targetUserIds : [],
                    })
                  }
                >
                  <option>All</option>
                  <option>Employees Only</option>
                  <option>Interns Only</option>
                  <option>Specific People</option>
                </select>
              </div>
            </div>

            {form.category === "Urgent" && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "9px 11px",
                  borderRadius: 10,
                  background: "var(--d-danger-soft)",
                  border: "1px solid rgba(220, 38, 38, 0.25)",
                  color: "var(--d-danger)",
                  fontSize: 12,
                  fontWeight: 600,
                }}
              >
                <AlertTriangle size={15} style={{ flexShrink: 0 }} />
                <span>
                  Urgent notices pop up in the center of recipients&apos; screens with a blurred backdrop and play an alert tone.
                </span>
              </div>
            )}

            {form.audience === "Specific People" && (
              <div
                style={{
                  border: "1px solid var(--d-border)",
                  borderRadius: 10,
                  padding: 10,
                  background: "var(--d-soft)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <label className="swld-label" style={{ margin: 0 }}>
                    Select Recipients * ({form.targetUserIds.length})
                  </label>
                  {form.targetUserIds.length > 0 && (
                    <button
                      type="button"
                      className="swld-btn swld-btn-ghost swld-btn-sm"
                      style={{ padding: "2px 7px", fontSize: 11 }}
                      onClick={() => setForm({ ...form, targetUserIds: [] })}
                    >
                      Clear
                    </button>
                  )}
                </div>

                {form.targetUserIds.length > 0 && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {form.targetUserIds.map((pid) => {
                      const person = directoryMap.get(pid);
                      return (
                        <span
                          key={pid}
                          className="swld-badge swld-badge-info"
                          style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "4px 8px" }}
                        >
                          {person?.name || pid}
                          <button
                            type="button"
                            onClick={() => toggleRecipient(pid)}
                            style={{
                              border: "none",
                              background: "transparent",
                              color: "inherit",
                              cursor: "pointer",
                              padding: 0,
                              display: "inline-flex",
                            }}
                            aria-label={`Remove ${person?.name || pid}`}
                          >
                            <X size={11} />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                )}

                <div className="swld-search-wrap" style={{ minWidth: 0 }}>
                  <Search size={14} />
                  <input
                    className="swld-input"
                    style={{ padding: "7px 10px 7px 32px", fontSize: 12.5 }}
                    placeholder="Search employee, intern, or role..."
                    value={recipientSearch}
                    onChange={(e) => setRecipientSearch(e.target.value)}
                  />
                </div>

                <div
                  style={{
                    maxHeight: 190,
                    overflowY: "auto",
                    display: "flex",
                    flexDirection: "column",
                    gap: 4,
                  }}
                >
                  {searchablePeople.length === 0 ? (
                    <div style={{ fontSize: 12, color: "var(--d-subtle)", textAlign: "center", padding: 10 }}>
                      No matching team member found.
                    </div>
                  ) : (
                    searchablePeople.map((p) => {
                      const checked = form.targetUserIds.includes(p.id);
                      return (
                        <label
                          key={p.id}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 9,
                            padding: "6px 8px",
                            borderRadius: 8,
                            border: `1px solid ${checked ? "var(--d-teal)" : "transparent"}`,
                            background: checked ? "var(--d-bg-elev)" : "transparent",
                            cursor: "pointer",
                            fontSize: 12.5,
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleRecipient(p.id)}
                          />
                          <span className="swld-avatar sm" style={{ width: 24, height: 24, fontSize: 9.5, flexShrink: 0 }}>
                            {getInitials(p.name)}
                          </span>
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ fontWeight: 700, color: "var(--d-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                              {p.name}
                            </div>
                            <div style={{ fontSize: 11, color: "var(--d-subtle)" }}>
                              {p.role}
                            </div>
                          </div>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            <div className="swld-field">
              <label className="swld-label">Message *</label>
              <textarea
                className="swld-textarea"
                required
                value={form.body}
                onChange={(e) => setForm({ ...form, body: e.target.value })}
                placeholder="Write announcement details..."
              />
            </div>

            <label className="swld-perm-chip" style={{ width: "fit-content" }}>
              <input
                type="checkbox"
                checked={form.pinned}
                onChange={(e) => setForm({ ...form, pinned: e.target.checked })}
              />
              <span>Pin to top</span>
            </label>

            <button type="submit" className="swld-btn swld-btn-primary">
              <Plus size={15} />
              {form.category === "Urgent" ? "Send Urgent Notice" : "Publish Notice"}
            </button>
          </form>
        </div>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {/* Filter & Tone Bar */}
        <div
          className="swld-card"
          style={{
            padding: "12px 16px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <div className="swld-tabs">
              {["All", "Unread", "Urgent"].map((f) => (
                <button
                  key={f}
                  type="button"
                  className={`swld-tab ${viewFilter === f ? "active" : ""}`}
                  onClick={() => setViewFilter(f)}
                >
                  {f}
                  {f === "Unread" && unreadCount > 0 ? ` (${unreadCount})` : ""}
                </button>
              ))}
            </div>
            {!canPost && (
              <span className="swld-badge swld-badge-neutral" style={{ fontSize: 11 }}>
                <Lock size={11} /> View Only
              </span>
            )}
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <button
              type="button"
              className="swld-btn swld-btn-ghost swld-btn-sm"
              onClick={toggleSound}
              title={soundOn ? "Mute notice tone" : "Enable notice tone"}
            >
              {soundOn ? <Volume2 size={13} /> : <VolumeX size={13} />}
              {soundOn ? "Tone On" : "Muted"}
            </button>
            <button
              type="button"
              className="swld-btn swld-btn-ghost swld-btn-sm"
              onClick={() => playNoticeTone({ urgent: false, force: true })}
              title="Preview notice chime"
            >
              Test Tone
            </button>
            {unreadCount > 0 && (
              <button
                type="button"
                className="swld-btn swld-btn-primary swld-btn-sm"
                onClick={markAllRead}
              >
                <CheckCheck size={13} /> Mark All Read
              </button>
            )}
          </div>
        </div>

        {sorted.length === 0 ? (
          <div className="swld-card" style={{ textAlign: "center", padding: 36, color: "var(--d-subtle)", fontSize: 13.5 }}>
            {viewFilter === "Unread"
              ? "You are all caught up — no unread notices."
              : viewFilter === "Urgent"
              ? "No urgent notices right now."
              : "No notices available yet."}
          </div>
        ) : (
          sorted.map((n) => {
            const unread = !isNoticeReadByUser(n, userId);
            const urgent = isUrgentNotice(n);
            const targeted = isNoticeTargetedToSpecificPeople(n);
            const readCount = Array.isArray(n.readByIds) ? n.readByIds.length : 0;
            const targetNamesList =
              Array.isArray(n.targetNames) && n.targetNames.length > 0
                ? n.targetNames
                : (n.targetUserIds || [])
                    .map((id) => directoryMap.get(id)?.name || id)
                    .filter(Boolean);

            return (
              <div
                key={n.id}
                className="swld-card"
                style={{
                  borderColor: urgent
                    ? "rgba(220, 38, 38, 0.45)"
                    : n.pinned || unread
                    ? "var(--d-teal)"
                    : "var(--d-border)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                    {unread && (
                      <span
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: "50%",
                          background: urgent ? "#dc2626" : "var(--d-teal)",
                          display: "inline-block",
                        }}
                        title="Unread notice"
                      />
                    )}
                    {n.pinned && (
                      <span className="swld-badge swld-badge-teal">
                        <Pin size={10} /> Pinned
                      </span>
                    )}
                    <span className={`swld-badge ${urgent ? "swld-badge-danger" : "swld-badge-info"}`}>
                      {urgent && <AlertTriangle size={10} />}
                      {n.category || "General"}
                    </span>
                    <span className="swld-badge swld-badge-neutral">
                      {targeted ? <UserCheck size={10} /> : <Users size={10} />}
                      {targeted
                        ? canPost && targetNamesList.length > 0
                          ? `To: ${targetNamesList.join(", ")}`
                          : "Personal Notice"
                        : n.audience || "All"}
                    </span>
                  </div>

                  <div className="swld-row-actions">
                    {unread ? (
                      <button
                        type="button"
                        className="swld-btn swld-btn-ghost swld-btn-sm"
                        onClick={() => markNoticesReadOnServer([n.id])}
                        title="Mark notice as read"
                      >
                        <CheckCircle2 size={13} /> Mark Read
                      </button>
                    ) : (
                      <span style={{ fontSize: 11, color: "var(--d-subtle)", fontWeight: 600, padding: "0 4px" }}>
                        Read
                      </span>
                    )}
                    {canPost && (
                      <>
                        <button
                          type="button"
                          className="swld-btn swld-btn-ghost swld-btn-sm"
                          onClick={() => togglePin(n.id)}
                          title="Pin / Unpin"
                        >
                          <Pin size={13} />
                        </button>
                        <button
                          type="button"
                          className="swld-btn swld-btn-danger swld-btn-sm"
                          onClick={() => remove(n.id)}
                          title="Delete notice"
                        >
                          <Trash2 size={13} />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <h3
                  style={{
                    fontFamily: "var(--font-head)",
                    fontSize: 16,
                    fontWeight: 800,
                    color: "var(--d-heading)",
                    margin: "10px 0 6px",
                  }}
                >
                  {n.title}
                </h3>
                <p
                  style={{
                    fontSize: 13.5,
                    color: "var(--d-text)",
                    lineHeight: 1.6,
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {n.body}
                </p>
                <div
                  style={{
                    fontSize: 11.5,
                    color: "var(--d-subtle)",
                    marginTop: 10,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                    flexWrap: "wrap",
                  }}
                >
                  <span>
                    Posted by {n.author || "Admin"} · {formatDate(n.createdAt)} at {formatTime(n.createdAt)}
                  </span>
                  {canPost && (
                    <span>
                      {readCount} read
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export function RemindersTab({ db, session, notify }) {
  const [filter, setFilter] = useState("Pending");
  const [form, setForm] = useState({
    title: "",
    date: todayISO(),
    time: "11:00",
    priority: "Medium",
    category: "Meeting",
    assignedTo: session?.name || "Super Admin",
  });

  const staffNames = [
    db.settings?.adminName || "Super Admin",
    ...(db.employees || []).map((e) => e.name),
    ...(db.interns || []).map((i) => i.name),
  ];

  const addReminder = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    updateAdminDB(
      (prev) => ({
        ...prev,
        reminders: [{ id: uid("rem"), ...form, done: false }, ...(prev.reminders || [])],
      }),
      { actor: session?.name, type: "Reminder", message: `Set reminder "${form.title}" for ${form.date}.` }
    );
    setForm({ ...form, title: "" });
    notify("Reminder scheduled!");
  };

  const toggleDone = (id) => {
    updateAdminDB((prev) => ({
      ...prev,
      reminders: (prev.reminders || []).map((r) =>
        r.id === id ? { ...r, done: !r.done } : r
      ),
    }));
  };

  const remove = (id) => {
    updateAdminDB((prev) => ({
      ...prev,
      reminders: (prev.reminders || []).filter((r) => r.id !== id),
    }));
  };

  const enableDesktopAlerts = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      notify("Browser notifications not supported");
      return;
    }
    const perm = await Notification.requestPermission();
    notify(perm === "granted" ? "Desktop alerts enabled!" : "Permission denied");
  };

  const today = todayISO();
  const list = (db.reminders || []).filter((r) => {
    if (filter === "Pending") return !r.done;
    if (filter === "Today") return !r.done && r.date === today;
    if (filter === "Done") return r.done;
    return true;
  });

  return (
    <div className="swld-grid-split">
      <div className="swld-card">
        <div className="swld-card-head">
          <div className="swld-card-title">Set Reminder</div>
          <button type="button" className="swld-btn swld-btn-ghost swld-btn-sm" onClick={enableDesktopAlerts}>
            <BellRing size={13} /> Enable Alerts
          </button>
        </div>
        <form onSubmit={addReminder} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="swld-field">
            <label className="swld-label">Reminder Title *</label>
            <input className="swld-input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Client demo call" />
          </div>
          <div className="swld-form-grid">
            <div className="swld-field">
              <label className="swld-label">Date</label>
              <input className="swld-input" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
            <div className="swld-field">
              <label className="swld-label">Time</label>
              <input className="swld-input" type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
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
              <label className="swld-label">Assigned To</label>
              <select className="swld-select" value={form.assignedTo} onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}>
                {Array.from(new Set(staffNames)).map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </div>
          </div>
          <button type="submit" className="swld-btn swld-btn-primary">
            <Plus size={15} /> Add Reminder
          </button>
        </form>
      </div>

      <div className="swld-card">
        <div className="swld-card-head">
          <div className="swld-card-title">Scheduled Reminders</div>
          <div className="swld-tabs">
            {["Pending", "Today", "Done", "All"].map((f) => (
              <button key={f} type="button" className={`swld-tab ${filter === f ? "active" : ""}`} onClick={() => setFilter(f)}>
                {f}
              </button>
            ))}
          </div>
        </div>
        {list.length === 0 ? (
          <div style={{ padding: 24, textAlign: "center", color: "var(--d-subtle)", fontSize: 13 }}>
            No reminders in this filter.
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {list.map((r) => (
              <div
                key={r.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: "12px 14px",
                  borderRadius: 12,
                  background: "var(--d-soft)",
                  border: "1px solid var(--d-border)",
                  opacity: r.done ? 0.65 : 1,
                }}
              >
                <button
                  type="button"
                  onClick={() => toggleDone(r.id)}
                  style={{ background: "none", border: "none", color: r.done ? "var(--d-success)" : "var(--d-muted)", cursor: "pointer" }}
                >
                  {r.done ? <CheckCircle2 size={20} /> : <Circle size={20} />}
                </button>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, color: "var(--d-heading)", textDecoration: r.done ? "line-through" : "none" }}>
                    {r.title}
                  </div>
                  <div style={{ fontSize: 11.5, color: "var(--d-subtle)", display: "flex", gap: 10, marginTop: 3 }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                      <Clock size={11} /> {formatDate(r.date)} · {r.time}
                    </span>
                    <span>{r.assignedTo}</span>
                  </div>
                </div>
                <span className={`swld-badge ${r.priority === "High" ? "swld-badge-danger" : r.priority === "Medium" ? "swld-badge-warn" : "swld-badge-neutral"}`}>
                  {r.priority}
                </span>
                <button type="button" className="swld-btn swld-btn-danger swld-btn-sm" onClick={() => remove(r.id)}>
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

