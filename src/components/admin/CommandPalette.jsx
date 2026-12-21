"use client";

import React, { useMemo, useState } from "react";
import { Search, ArrowRight, X } from "lucide-react";
import { ADMIN_MODULES, canAccess } from "@/lib/admin-store";

export default function CommandPalette({ open, onClose, db, session, onNavigate }) {
  const [q, setQ] = useState("");

  const results = useMemo(() => {
    const query = q.trim().toLowerCase();
    const items = [];

    ADMIN_MODULES.forEach((m) => {
      if (canAccess(session, m.id)) {
        items.push({
          id: `mod_${m.id}`,
          type: "Module",
          title: m.label,
          sub: m.group,
          tab: m.id,
        });
      }
    });

    if (canAccess(session, "employees")) {
      (db.employees || []).forEach((e) =>
        items.push({
          id: e.id,
          type: "Employee",
          title: e.name,
          sub: `${e.designation} · ${e.loginId}`,
          tab: "employees",
        })
      );
    }

    if (canAccess(session, "interns")) {
      (db.interns || []).forEach((i) =>
        items.push({
          id: i.id,
          type: "Intern",
          title: i.name,
          sub: `${i.track} · ${i.internCode}`,
          tab: "interns",
        })
      );
    }

    if (canAccess(session, "leads")) {
      (db.leads || []).forEach((l) =>
        items.push({
          id: l.id,
          type: "Lead",
          title: l.name,
          sub: `${l.service} · ${l.status}`,
          tab: "leads",
        })
      );
    }

    if (canAccess(session, "work")) {
      (db.tasks || []).forEach((t) =>
        items.push({
          id: t.id,
          type: "Task",
          title: t.title,
          sub: `${t.assignee} · ${t.status}`,
          tab: "work",
        })
      );
    }

    if (!query) return items.slice(0, 12);
    return items
      .filter(
        (it) =>
          it.title.toLowerCase().includes(query) ||
          it.sub.toLowerCase().includes(query) ||
          it.type.toLowerCase().includes(query)
      )
      .slice(0, 14);
  }, [q, db, session]);

  if (!open) return null;

  return (
    <div
      className="swld-modal-backdrop"
      onClick={onClose}
      style={{ alignItems: "flex-start", paddingTop: "12vh" }}
    >
      <div className="swld-cmd-box" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "14px 16px",
            borderBottom: "1px solid var(--d-border)",
          }}
        >
          <Search size={17} style={{ color: "var(--d-subtle)" }} />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search modules, employees, interns, leads, tasks..."
            style={{
              flex: 1,
              border: "none",
              background: "transparent",
              outline: "none",
              color: "var(--d-heading)",
              fontSize: 14.5,
            }}
          />
          <button
            type="button"
            className="swld-icon-btn"
            style={{ width: 28, height: 28 }}
            onClick={onClose}
            aria-label="Close search"
          >
            <X size={14} />
          </button>
        </div>
        <div style={{ maxHeight: 360, overflowY: "auto", padding: "6px 0" }}>
          {results.length === 0 ? (
            <div style={{ padding: 24, textAlign: "center", color: "var(--d-subtle)", fontSize: 13 }}>
              No matching results for &ldquo;{q}&rdquo;
            </div>
          ) : (
            results.map((item) => (
              <button
                key={item.id}
                type="button"
                className="swld-cmd-item"
                onClick={() => {
                  onNavigate(item.tab);
                  setQ("");
                  onClose();
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, color: "var(--d-heading)" }}>{item.title}</div>
                  <div style={{ fontSize: 11.5, color: "var(--d-subtle)" }}>{item.sub}</div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span className="swld-badge swld-badge-teal">{item.type}</span>
                  <ArrowRight size={14} />
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

