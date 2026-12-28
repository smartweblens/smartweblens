"use client";

import React, { useState } from "react";
import { Mail, Paperclip, Send, X } from "lucide-react";

export default function SendDocumentEmailModal({
  docLabel = "Document",
  refNo = "",
  defaultEmail = "",
  defaultName = "",
  filename = "SmartWebLens-Document.pdf",
  sending = false,
  onClose,
  onSend,
}) {
  const [email, setEmail] = useState(defaultEmail || "");
  const [recipientName, setRecipientName] = useState(defaultName || "");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Please enter a valid recipient email address.");
      return;
    }
    setError("");
    await onSend({
      to: cleanEmail,
      recipientName: recipientName.trim(),
      message: message.trim(),
    });
  };

  return (
    <div className="swld-modal-backdrop" onClick={() => !sending && onClose()}>
      <div
        className="swld-modal"
        style={{ maxWidth: 480 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="swld-modal-head">
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: 9,
                background: "var(--d-soft)",
                border: "1px solid var(--d-border)",
                color: "var(--d-teal-text)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Mail size={16} />
            </div>
            <div>
              <div className="swld-modal-title" style={{ fontSize: 15 }}>
                Send {docLabel} via Email
              </div>
              {refNo && (
                <div style={{ fontSize: 11.5, color: "var(--d-muted)" }}>
                  Ref: <strong style={{ color: "var(--d-teal-text)" }}>{refNo}</strong>
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            className="swld-icon-btn"
            disabled={sending}
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "grid", gap: 14, paddingTop: 4 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "10px 12px",
              borderRadius: 10,
              background: "var(--d-bg-soft, #f1f5f9)",
              border: "1px solid var(--d-border)",
              fontSize: 12.5,
              color: "var(--d-muted)",
            }}
          >
            <Paperclip size={14} style={{ flexShrink: 0, color: "var(--d-teal-text)" }} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 700, color: "var(--d-heading)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {filename}
              </div>
              <div style={{ fontSize: 11.5 }}>
                The latest live PDF will be generated and attached automatically.
              </div>
            </div>
          </div>

          <div className="swld-field">
            <label className="swld-label">Recipient Email *</label>
            <input
              type="email"
              className="swld-input"
              placeholder="client@company.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError("");
              }}
              required
              autoFocus
            />
          </div>

          <div className="swld-field">
            <label className="swld-label">Recipient Name</label>
            <input
              type="text"
              className="swld-input"
              placeholder="e.g. Rahul Sharma"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
            />
          </div>

          <div className="swld-field">
            <label className="swld-label">Personal Note (Optional)</label>
            <textarea
              className="swld-textarea"
              style={{ minHeight: 72 }}
              placeholder="Add an optional message to include in the email body..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={1500}
            />
          </div>

          {error && (
            <div style={{ fontSize: 12.5, color: "#dc2626", fontWeight: 600 }}>
              {error}
            </div>
          )}

          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              gap: 8,
              paddingTop: 10,
              borderTop: "1px solid var(--d-border)",
            }}
          >
            <button
              type="button"
              className="swld-btn swld-btn-ghost"
              disabled={sending}
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="swld-btn swld-btn-primary"
              disabled={sending}
            >
              <Send size={14} />
              {sending ? "Generating PDF & Sending..." : "Send Email with PDF"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
