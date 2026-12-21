"use client";

import React, { useState } from "react";
import { Plus, Pin, Trash2, BellRing, CheckCircle2, Circle, Clock } from "lucide-react";
import { formatDate, todayISO, uid, updateAdminDB } from "@/lib/admin-store";

export function NoticesTab({ db, session, notify }) {
  const [form, setForm] = useState({
    title: "",
    category: "General",
    audience: "All",
    pinned: false,
    body: "",
  });

  const handlePost = (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.body.trim()) return;
    updateAdminDB(
      (prev) => ({
        ...prev,
        notices: [
          {
            id: uid("not"),
            ...form,
            author: session?.name || "Super Admin",
            createdAt: new Date().toISOString(),
          },
          ...(prev.notices || []),
        ],
      }),
      { actor: session?.name, type: "Notice", message: `Posted notice "${form.title}".` }
    );
    setForm({ title: "", category: "General", audience: "All", pinned: false, body: "" });
    notify("Notice published!");
  };

  const togglePin = (id) => {
    updateAdminDB((prev) => ({
      ...prev,
      notices: (prev.notices || []).map((n) =>
        n.id === id ? { ...n, pinned: !n.pinned } : n
      ),
    }));
  };

  const remove = (id) => {
    updateAdminDB((prev) => ({
      ...prev,
      notices: (prev.notices || []).filter((n) => n.id !== id),
    }));
    notify("Notice removed");
  };

  const sorted = [...(db.notices || [])].sort((a, b) => Number(b.pinned) - Number(a.pinned));

  return (
    <div className="swld-grid-split">
      <div className="swld-card">
        <div className="swld-card-head">
          <div className="swld-card-title">Post New Notice</div>
        </div>
        <form onSubmit={handlePost} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="swld-field">
            <label className="swld-label">Title *</label>
            <input className="swld-input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Office closed on Friday" />
          </div>
          <div className="swld-form-grid">
            <div className="swld-field">
              <label className="swld-label">Category</label>
              <select className="swld-select" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                <option>General</option>
                <option>Urgent</option>
                <option>Holiday</option>
                <option>Policy</option>
                <option>Event</option>
              </select>
            </div>
            <div className="swld-field">
              <label className="swld-label">Audience</label>
              <select className="swld-select" value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })}>
                <option>All</option>
                <option>Employees Only</option>
                <option>Interns Only</option>
              </select>
            </div>
          </div>
          <div className="swld-field">
            <label className="swld-label">Message *</label>
            <textarea className="swld-textarea" required value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} placeholder="Write announcement details..." />
          </div>
          <label className="swld-perm-chip" style={{ width: "fit-content" }}>
            <input type="checkbox" checked={form.pinned} onChange={(e) => setForm({ ...form, pinned: e.target.checked })} />
            <span>Pin to top</span>
          </label>
          <button type="submit" className="swld-btn swld-btn-primary">
            <Plus size={15} /> Publish Notice
          </button>
        </form>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {sorted.map((n) => (
          <div key={n.id} className="swld-card" style={{ borderColor: n.pinned ? "var(--d-teal)" : "var(--d-border)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                {n.pinned && <span className="swld-badge swld-badge-teal"><Pin size={10} /> Pinned</span>}
                <span className={`swld-badge ${n.category === "Urgent" ? "swld-badge-danger" : "swld-badge-info"}`}>{n.category}</span>
                <span className="swld-badge swld-badge-neutral">{n.audience}</span>
              </div>
              <div className="swld-row-actions">
                <button type="button" className="swld-btn swld-btn-ghost swld-btn-sm" onClick={() => togglePin(n.id)} title="Pin/Unpin">
                  <Pin size={13} />
                </button>
                <button type="button" className="swld-btn swld-btn-danger swld-btn-sm" onClick={() => remove(n.id)}>
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
            <h3 style={{ fontFamily: "var(--font-head)", fontSize: 16, fontWeight: 800, color: "var(--d-heading)", margin: "10px 0 6px" }}>
              {n.title}
            </h3>
            <p style={{ fontSize: 13.5, color: "var(--d-text)", lineHeight: 1.6 }}>{n.body}</p>
            <div style={{ fontSize: 11.5, color: "var(--d-subtle)", marginTop: 10 }}>
              Posted by {n.author} · {formatDate(n.createdAt)}
            </div>
          </div>
        ))}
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

