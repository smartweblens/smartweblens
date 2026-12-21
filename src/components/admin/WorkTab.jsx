"use client";

import React, { useState } from "react";
import { Plus, Trash2, X, LayoutGrid, List, Calendar } from "lucide-react";
import { formatDate, todayISO, uid, updateAdminDB } from "@/lib/admin-store";

const COLUMNS = ["To Do", "In Progress", "Review", "Done"];

export default function WorkTab({ db, session, notify }) {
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

  const priorityClass = (p) =>
    p === "High" ? "swld-badge-danger" : p === "Medium" ? "swld-badge-warn" : "swld-badge-neutral";

  return (
    <div>
      <div className="swld-card" style={{ marginBottom: 18 }}>
        <div className="swld-toolbar" style={{ marginBottom: 0 }}>
          <div>
            <div className="swld-card-title">Work & Task Assignment Board</div>
            <div className="swld-card-sub">Assign tasks to employees & interns and track sprint progress.</div>
          </div>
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
        </div>
      </div>

      {view === "kanban" ? (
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
      )}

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
    </div>
  );
}

