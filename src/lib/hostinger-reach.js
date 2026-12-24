const REACH_API_BASE = "https://developers.hostinger.com/api/reach/v1";

export function isReachConfigured() {
  return Boolean(
    process.env.HOSTINGER_REACH_API_TOKEN &&
      process.env.HOSTINGER_REACH_PROFILE_UUID
  );
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
}

function normalizePhone(raw) {
  const cleaned = String(raw || "").replace(/[^\d+]/g, "").trim();
  if (!cleaned) return undefined;
  if (cleaned.startsWith("+") && cleaned.length >= 8 && cleaned.length <= 20) {
    return cleaned;
  }
  const digits = cleaned.replace(/\D/g, "");
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  if (digits.length >= 8 && digits.length <= 15) return `+${digits}`;
  return undefined;
}

function splitName(fullName) {
  const parts = String(fullName || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return {};
  if (parts.length === 1) return { name: parts[0] };
  return { name: parts[0], surname: parts.slice(1).join(" ") };
}

/**
 * Best-effort sync of a contact/subscriber into Hostinger Reach.
 * Never throws so public lead forms remain resilient.
 */
export async function syncContactToReach({ email, name, phone, note } = {}) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!isValidEmail(cleanEmail)) {
    return { ok: false, skipped: true, reason: "Invalid or missing email" };
  }
  if (!isReachConfigured()) {
    return { ok: false, skipped: true, reason: "Hostinger Reach not configured" };
  }

  const token = process.env.HOSTINGER_REACH_API_TOKEN;
  const profileUuid = process.env.HOSTINGER_REACH_PROFILE_UUID;

  const payload = {
    email: cleanEmail,
    ...splitName(name),
  };

  const normalizedPhone = normalizePhone(phone);
  if (normalizedPhone) payload.phone = normalizedPhone;

  const cleanNote = String(note || "").trim().slice(0, 75);
  if (cleanNote) payload.note = cleanNote;

  try {
    const res = await fetch(
      `${REACH_API_BASE}/profiles/${encodeURIComponent(profileUuid)}/contacts`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
        cache: "no-store",
      }
    );

    if (res.ok) {
      return { ok: true, status: res.status };
    }

    const text = await res.text().catch(() => "");
    // Treat duplicate contact responses gracefully as success
    if (res.status === 409 || /already exists|duplicate/i.test(text)) {
      return { ok: true, alreadyExists: true, status: res.status };
    }

    return {
      ok: false,
      status: res.status,
      error: text || `Hostinger Reach API returned ${res.status}`,
    };
  } catch (err) {
    return {
      ok: false,
      error: err?.message || "Failed to reach Hostinger Reach API",
    };
  }
}
