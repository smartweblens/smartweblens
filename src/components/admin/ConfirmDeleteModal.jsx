"use client";

import React from "react";
import { AlertTriangle, RotateCcw, Trash2, X } from "lucide-react";

export default function ConfirmDeleteModal({
  title = "Move to Trash?",
  itemLabel = "",
  description = "This record will be moved to Trash and kept for 30 days. You can restore it anytime from the Trash tab.",
  confirmText = "Move to Trash",
  permanent = false,
  onConfirm,
  onCancel,
}) {
  return (
    <div className="swld-modal-backdrop" onClick={onCancel}>
      <div
        className="swld-modal"
        style={{ maxWidth: 430 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="swld-modal-head">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                background: permanent ? "var(--d-danger-soft)" : "var(--d-warn-soft)",
                color: permanent ? "var(--d-danger)" : "var(--d-warn)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              {permanent ? <AlertTriangle size={17} /> : <Trash2 size={16} />}
            </div>
            <div className="swld-modal-title" style={{ fontSize: 15.5 }}>
              {title}
            </div>
          </div>
          <button
            type="button"
            className="swld-icon-btn"
            onClick={onCancel}
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        <div style={{ display: "grid", gap: 12 }}>
          {itemLabel && (
            <div
              style={{
                padding: "9px 12px",
                borderRadius: 9,
                background: "var(--d-soft)",
                border: "1px solid var(--d-border)",
                fontSize: 13,
                fontWeight: 700,
                color: "var(--d-heading)",
                wordBreak: "break-word",
              }}
            >
              {itemLabel}
            </div>
          )}
          <div style={{ fontSize: 13, color: "var(--d-muted)", lineHeight: 1.55 }}>
            {description}
          </div>
          {!permanent && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                fontSize: 12,
                color: "var(--d-text)",
                fontWeight: 600,
              }}
            >
              <RotateCcw size={13} /> Recoverable for 30 days inside System → Trash
            </div>
          )}
        </div>

        <div className="swld-modal-foot" style={{ marginTop: 18 }}>
          <button
            type="button"
            className="swld-btn swld-btn-ghost"
            onClick={onCancel}
          >
            Cancel
          </button>
          <button
            type="button"
            className="swld-btn swld-btn-danger"
            onClick={onConfirm}
          >
            <Trash2 size={14} /> {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
