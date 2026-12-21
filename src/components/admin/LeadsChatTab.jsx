"use client";

import React, { useMemo, useState } from "react";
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
} from "lucide-react";
import { exportToCSV, formatDate, formatTime, getInitials, uid, updateAdminDB } from "@/lib/admin-store";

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
    const defaultMembers = [
      session?.name || "Super Admin",
      ...(db.employees || []).map((e) => e.name),
    ];
    updateAdminDB(
      (prev) => ({
        ...prev,
        groups: [
          {
            id: newGrpId,
            name: `Lead: ${lead.name}`,
            description: `${lead.service} · ${lead.phone || lead.email}`,
            members: Array.from(new Set(defaultMembers)),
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

export function ChatTab({ db, session, notify, activeGroupId, onSelectGroup }) {
  const groups = db.groups || [];
  const selectedId =
    activeGroupId && groups.some((g) => g.id === activeGroupId)
      ? activeGroupId
      : groups[0]?.id || null;
  const activeGroup = groups.find((g) => g.id === selectedId);

  const [text, setText] = useState("");
  const [tag, setTag] = useState("");
  const [newOpen, setNewOpen] = useState(false);
  const [grpForm, setGrpForm] = useState({ name: "", description: "", members: [session?.name || "Super Admin"] });

  const allPeople = [
    db.settings?.adminName || "Super Admin",
    ...(db.employees || []).map((e) => e.name),
    ...(db.interns || []).map((i) => i.name),
  ];

  const groupMessages = (db.messages || []).filter((m) => m.groupId === selectedId);

  const sendMessage = (e) => {
    e.preventDefault();
    if (!text.trim() || !selectedId) return;
    updateAdminDB((prev) => ({
      ...prev,
      messages: [
        ...(prev.messages || []),
        {
          id: uid("msg"),
          groupId: selectedId,
          sender: session?.name || "Super Admin",
          role: session?.role || "Admin",
          text: text.trim(),
          tag: tag || null,
          createdAt: new Date().toISOString(),
        },
      ],
    }));
    setText("");
    setTag("");
  };

  const createGroup = (e) => {
    e.preventDefault();
    if (!grpForm.name.trim()) return;
    const id = uid("grp");
    updateAdminDB(
      (prev) => ({
        ...prev,
        groups: [
          {
            id,
            name: grpForm.name.trim(),
            description: grpForm.description.trim(),
            members: grpForm.members.length ? grpForm.members : [session?.name || "Super Admin"],
            linkedLeadId: null,
            createdAt: new Date().toISOString(),
          },
          ...(prev.groups || []),
        ],
      }),
      { actor: session?.name, type: "Chat", message: `Created chat group "${grpForm.name}".` }
    );
    onSelectGroup(id);
    setGrpForm({ name: "", description: "", members: [session?.name || "Super Admin"] });
    setNewOpen(false);
    notify("Chat group created!");
  };

  const deleteGroup = (grp) => {
    if (grp.id === "grp_general") {
      notify("General Team group cannot be deleted");
      return;
    }
    updateAdminDB((prev) => ({
      ...prev,
      groups: (prev.groups || []).filter((g) => g.id !== grp.id),
      messages: (prev.messages || []).filter((m) => m.groupId !== grp.id),
    }));
    onSelectGroup("grp_general");
    notify("Group removed");
  };

  const toggleMember = (name) => {
    setGrpForm((prev) => ({
      ...prev,
      members: prev.members.includes(name)
        ? prev.members.filter((m) => m !== name)
        : [...prev.members, name],
    }));
  };

  return (
    <div className="swld-chat-shell">
      {/* Left groups list */}
      <div className="swld-chat-list">
        <div style={{ padding: 14, borderBottom: "1px solid var(--d-border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <strong style={{ fontSize: 13.5, color: "var(--d-heading)" }}>Team Groups</strong>
          <button type="button" className="swld-btn swld-btn-primary swld-btn-sm" onClick={() => setNewOpen(true)}>
            <Plus size={13} /> New
          </button>
        </div>
        <div style={{ flex: 1, overflowY: "auto" }}>
          {groups.map((grp) => {
            const count = (db.messages || []).filter((m) => m.groupId === grp.id).length;
            return (
              <button
                key={grp.id}
                type="button"
                className={`swld-chat-group-btn ${grp.id === selectedId ? "active" : ""}`}
                onClick={() => onSelectGroup(grp.id)}
              >
                <span className="swld-avatar sm">
                  <Hash size={13} />
                </span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 13, color: "var(--d-heading)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {grp.name}
                  </div>
                  <div style={{ fontSize: 11, color: "var(--d-subtle)" }}>
                    {grp.members?.length || 0} members · {count} msgs
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right active conversation */}
      <div className="swld-chat-main">
        {activeGroup ? (
          <>
            <div style={{ padding: "12px 18px", borderBottom: "1px solid var(--d-border)", display: "flex", justifyContent: "space-between", alignItems: "center", background: "var(--d-bg-elev)" }}>
              <div>
                <div style={{ fontWeight: 800, color: "var(--d-heading)", fontSize: 15 }}>
                  # {activeGroup.name}
                </div>
                <div style={{ fontSize: 11.5, color: "var(--d-subtle)", display: "flex", alignItems: "center", gap: 6 }}>
                  <Users size={12} /> {(activeGroup.members || []).join(", ")}
                </div>
              </div>
              {activeGroup.id !== "grp_general" && (
                <button type="button" className="swld-btn swld-btn-danger swld-btn-sm" onClick={() => deleteGroup(activeGroup)}>
                  <Trash2 size={13} />
                </button>
              )}
            </div>

            <div className="swld-chat-messages">
              {groupMessages.length === 0 ? (
                <div style={{ margin: "auto", color: "var(--d-subtle)", fontSize: 13 }}>
                  No messages yet. Start the discussion!
                </div>
              ) : (
                groupMessages.map((msg) => {
                  const mine = msg.sender === session?.name;
                  return (
                    <div key={msg.id} className={`swld-msg ${mine ? "mine" : ""}`}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                        <span className="swld-avatar sm" style={{ width: 22, height: 22, fontSize: 9 }}>
                          {getInitials(msg.sender)}
                        </span>
                        <strong style={{ fontSize: 12, color: "var(--d-heading)" }}>{msg.sender}</strong>
                        <span style={{ fontSize: 10.5, color: "var(--d-subtle)" }}>{formatTime(msg.createdAt)}</span>
                        {msg.tag && (
                          <span className={`swld-badge ${msg.tag === "Urgent" ? "swld-badge-danger" : "swld-badge-teal"}`}>
                            {msg.tag}
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 13, lineHeight: 1.55, whiteSpace: "pre-wrap", color: "var(--d-text)" }}>
                        {msg.text}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <form className="swld-chat-composer" onSubmit={sendMessage}>
              <select
                className="swld-select"
                style={{ width: 105, padding: "9px 8px", fontSize: 12 }}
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
                placeholder={`Message #${activeGroup.name}...`}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <button type="submit" className="swld-btn swld-btn-primary">
                <Send size={15} /> Send
              </button>
            </form>
          </>
        ) : (
          <div style={{ margin: "auto", color: "var(--d-subtle)" }}>Select or create a group</div>
        )}
      </div>

      {newOpen && (
        <div className="swld-modal-backdrop" onClick={() => setNewOpen(false)}>
          <div className="swld-modal" style={{ maxWidth: 500 }} onClick={(e) => e.stopPropagation()}>
            <div className="swld-modal-head">
              <div className="swld-modal-title">Create Team Chat Group</div>
              <button type="button" className="swld-icon-btn" onClick={() => setNewOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={createGroup}>
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div className="swld-field">
                  <label className="swld-label">Group Name *</label>
                  <input className="swld-input" required placeholder="e.g. Patna School Client" value={grpForm.name} onChange={(e) => setGrpForm({ ...grpForm, name: e.target.value })} />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Description</label>
                  <input className="swld-input" value={grpForm.description} onChange={(e) => setGrpForm({ ...grpForm, description: e.target.value })} />
                </div>
                <div className="swld-field">
                  <label className="swld-label">Select Members</label>
                  <div className="swld-perm-grid">
                    {Array.from(new Set(allPeople)).map((name) => (
                      <label key={name} className="swld-perm-chip">
                        <input
                          type="checkbox"
                          checked={grpForm.members.includes(name)}
                          onChange={() => toggleMember(name)}
                        />
                        <span>{name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
              <div className="swld-modal-foot">
                <button type="button" className="swld-btn swld-btn-ghost" onClick={() => setNewOpen(false)}>Cancel</button>
                <button type="submit" className="swld-btn swld-btn-primary">Create Group</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

