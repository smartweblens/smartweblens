"use client";

import React, { useMemo, useState } from "react";
import { RotateCcw, Search, Trash2 } from "lucide-react";
import {
  TRASH_RETENTION_DAYS,
  formatDate,
  formatTime,
  pruneExpiredTrash,
  restoreTrashRecord,
  updateAdminDB,
} from "@/lib/admin-store";
import ConfirmDeleteModal from "./ConfirmDeleteModal";

const ENTITY_META = {
  clients: { label: "Client", badge: "swld-badge-info" },
  employees: { label: "Employee", badge: "swld-badge-neutral" },
  interns: { label: "Intern", badge: "swld-badge-neutral" },
  quotations: { label: "Quotation", badge: "swld-badge-warn" },
  invoices: { label: "Invoice", badge: "swld-badge-success" },
};

const FILTER_TABS = [
  { id: "all", label: "All" },
  { id: "clients", label: "Clients" },
  { id: "employees", label: "Employees" },
  { id: "interns", label: "Interns" },
  { id: "quotations", label: "Quotations" },
  { id: "invoices", label: "Invoices" },
];

const getDaysLeft = (deletedAt) => {
  const ts = Date.parse(deletedAt || "");
  if (!Number.isFinite(ts)) return TRASH_RETENTION_DAYS;
  const elapsedDays = Math.floor((Date.now() - ts) / (24 * 60 * 60 * 1000));
  return Math.max(0, TRASH_RETENTION_DAYS - elapsedDays);
};

export default function TrashTab({ db, session, notify }) {
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [confirmPurge, setConfirmPurge] = useState(null);
  const [confirmEmpty, setConfirmEmpty] = useState(false);

  const items = useMemo(() => pruneExpiredTrash(db.trash || []), [db.trash]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (filter !== "all" && item.entity !== filter) return false;
      if (!q) return true;
      return [item.label, item.sublabel, item.deletedBy, item.entity]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [items, filter, search]);

  const handleRestore = (item) => {
    updateAdminDB(
      (prev) => restoreTrashRecord(prev, item),
      {
        actor: session?.name,
        type: "Restore",
        message: `Restored ${ENTITY_META[item.entity]?.label || "record"} "${item.label}" from Trash.`,
      }
    );
    notify(`Restored "${item.label}"`);
  };

  const handlePermanentDelete = (item) => {
    updateAdminDB(
      (prev) => ({
        ...prev,
        trash: (prev.trash || []).filter((t) => t.id !== item.id),
      }),
      {
        actor: session?.name,
        type: "Trash",
        message: `Permanently deleted "${item.label}" from Trash.`,
      }
    );
    setConfirmPurge(null);
    notify("Deleted permanently");
  };

  const handleEmptyTrash = () => {
    const count = items.length;
    updateAdminDB(
      (prev) => ({ ...prev, trash: [] }),
      {
        actor: session?.name,
        type: "Trash",
        message: `Emptied Trash (${count} record${count === 1 ? "" : "s"} permanently deleted).`,
      }
    );
    setConfirmEmpty(false);
    notify("Trash emptied");
  };

  return (
    <div>
      <div className="swld-card">
        <div className="swld-card-head">
          <div>
            <div className="swld-card-title">Recently Deleted (Trash)</div>
            <div className="swld-card-sub">
              Deleted Clients, Employees, Interns, Quotations, and Invoices stay here for 30 days and can be restored in one click.
            </div>
          </div>
          {items.length > 0 && (
            <button
              type="button"
              className="swld-btn swld-btn-danger swld-btn-sm"
              onClick={() => setConfirmEmpty(true)}
            >
              <Trash2 size={13} /> Empty Trash
            </button>
          )}
        </div>

        <div className="swld-toolbar">
          <div className="swld-search-wrap">
            <Search size={14} />
            <input
              className="swld-input"
              placeholder="Search deleted records..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="swld-tabs">
            {FILTER_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`swld-tab ${filter === t.id ? "active" : ""}`}
                onClick={() => setFilter(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div style={{ padding: "40px 16px", textAlign: "center", color: "var(--d-subtle)" }}>
            <Trash2 size={28} style={{ margin: "0 auto 10px", opacity: 0.45 }} />
            <div style={{ fontWeight: 700, color: "var(--d-heading)", marginBottom: 4 }}>
              {items.length === 0 ? "Trash is empty" : "No deleted records match your filter"}
            </div>
            <div style={{ fontSize: 12.5 }}>
              Any deleted client, staff member, quotation, or invoice will appear here for 30 days.
            </div>
          </div>
        ) : (
          <div className="swld-table-wrap">
            <table className="swld-table">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Record</th>
                  <th>Deleted By</th>
                  <th>Deleted On</th>
                  <th>Retention</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => {
                  const meta = ENTITY_META[item.entity] || {
                    label: item.entity,
                    badge: "swld-badge-neutral",
                  };
                  const daysLeft = getDaysLeft(item.deletedAt);
                  return (
                    <tr key={item.id}>
                      <td>
                        <span className={`swld-badge ${meta.badge}`}>{meta.label}</span>
                      </td>
                      <td>
                        <div style={{ fontWeight: 700, color: "var(--d-heading)" }}>
                          {item.label}
                        </div>
                        {item.sublabel && (
                          <div style={{ fontSize: 11.5, color: "var(--d-subtle)" }}>
                            {item.sublabel}
                          </div>
                        )}
                      </td>
                      <td style={{ fontSize: 12.5 }}>{item.deletedBy || "Admin"}</td>
                      <td style={{ fontSize: 12.5, whiteSpace: "nowrap" }}>
                        {formatDate(item.deletedAt)} · {formatTime(item.deletedAt)}
                      </td>
                      <td>
                        <span
                          className={`swld-badge ${
                            daysLeft <= 5 ? "swld-badge-danger" : "swld-badge-neutral"
                          }`}
                        >
                          {daysLeft}d left
                        </span>
                      </td>
                      <td>
                        <div className="swld-row-actions">
                          <button
                            type="button"
                            className="swld-btn swld-btn-primary swld-btn-sm"
                            onClick={() => handleRestore(item)}
                          >
                            <RotateCcw size={13} /> Restore
                          </button>
                          <button
                            type="button"
                            className="swld-btn swld-btn-danger swld-btn-sm"
                            onClick={() => setConfirmPurge(item)}
                            title="Delete permanently"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {confirmPurge && (
        <ConfirmDeleteModal
          title="Delete Permanently?"
          itemLabel={confirmPurge.label}
          description="This action cannot be undone. This record will be permanently removed from the database."
          confirmText="Delete Permanently"
          permanent
          onConfirm={() => handlePermanentDelete(confirmPurge)}
          onCancel={() => setConfirmPurge(null)}
        />
      )}

      {confirmEmpty && (
        <ConfirmDeleteModal
          title="Empty Trash?"
          itemLabel={`${items.length} record${items.length === 1 ? "" : "s"} in Trash`}
          description="This action cannot be undone. Every item currently inside Trash will be permanently deleted."
          confirmText="Empty Trash"
          permanent
          onConfirm={handleEmptyTrash}
          onCancel={() => setConfirmEmpty(false)}
        />
      )}
    </div>
  );
}
