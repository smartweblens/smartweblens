// Shared notice permissions, targeting, read-state, and tone alert helpers.
import { isHrOrAdminUser } from "@/lib/chat-utils";

export const NOTICE_POST_PERMISSION = "notices_post";
export const NOTICE_SOUND_KEY = "swl-notice-sound";

export const canPostNotices = (session, state = {}) => {
  if (!session) return false;
  if (session.userType === "admin") return true;
  if (isHrOrAdminUser(session, state)) return true;
  return (
    Array.isArray(session.permissions) &&
    session.permissions.includes(NOTICE_POST_PERMISSION)
  );
};

export const isUrgentNotice = (notice) =>
  String(notice?.category || "").toLowerCase() === "urgent" ||
  Boolean(notice?.urgent);

export const isNoticeTargetedToSpecificPeople = (notice) =>
  notice?.audience === "Specific People" ||
  (Array.isArray(notice?.targetUserIds) && notice.targetUserIds.length > 0);

export const isNoticeVisibleToUser = (notice, session, state = {}) => {
  if (!notice || !session) return false;
  if (session.userType === "admin") return true;
  if (notice.authorId && notice.authorId === session.id) return true;
  // Also let HR / notice managers view notices they posted even without authorId (legacy)
  if (
    notice.author &&
    session.name &&
    String(notice.author).toLowerCase() === String(session.name).toLowerCase() &&
    canPostNotices(session, state)
  ) {
    return true;
  }

  if (isNoticeTargetedToSpecificPeople(notice)) {
    const ids = Array.isArray(notice.targetUserIds) ? notice.targetUserIds : [];
    return ids.includes(session.id);
  }

  const aud = String(notice.audience || "All").trim();
  if (aud === "Employees Only") return session.userType === "employee";
  if (aud === "Interns Only") return session.userType === "intern";
  return true;
};

export const isNoticeReadByUser = (notice, userId) => {
  if (!notice || !userId) return false;
  if (Array.isArray(notice.readByIds) && notice.readByIds.includes(userId)) {
    return true;
  }
  return false;
};

export const getUnreadNoticesForUser = (notices = [], session, state = {}) => {
  if (!session?.id) return [];
  return (notices || []).filter(
    (n) => isNoticeVisibleToUser(n, session, state) && !isNoticeReadByUser(n, session.id)
  );
};

// ── Web Audio API Notice Tone Synthesizer (zero external files, works offline) ──
let sharedAudioCtx = null;

const getAudioContext = () => {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  return sharedAudioCtx;
};

export const unlockNoticeAudio = () => {
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
  } catch {
    // Ignore unsupported audio contexts
  }
};

export const isNoticeSoundEnabled = () => {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(NOTICE_SOUND_KEY) !== "false";
  } catch {
    return true;
  }
};

export const setNoticeSoundEnabled = (enabled) => {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(NOTICE_SOUND_KEY, enabled ? "true" : "false");
  } catch {
    // Ignore storage errors
  }
};

const scheduleToneNote = (ctx, freq, startOffset, duration, volume, type = "sine") => {
  const start = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
};

export const playNoticeTone = ({ urgent = false, force = false } = {}) => {
  if (typeof window === "undefined") return false;
  if (!force && !isNoticeSoundEnabled()) return false;
  try {
    const ctx = getAudioContext();
    if (!ctx) return false;
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }

    if (urgent) {
      // Crisp urgent double-chime (stands out immediately)
      scheduleToneNote(ctx, 880, 0.0, 0.16, 0.22, "triangle");
      scheduleToneNote(ctx, 1174.66, 0.14, 0.18, 0.24, "triangle");
      scheduleToneNote(ctx, 880, 0.36, 0.16, 0.22, "triangle");
      scheduleToneNote(ctx, 1318.51, 0.5, 0.28, 0.26, "triangle");
    } else {
      // Pleasant soft 2-note notification chime
      scheduleToneNote(ctx, 523.25, 0.0, 0.18, 0.16, "sine");
      scheduleToneNote(ctx, 783.99, 0.13, 0.28, 0.18, "sine");
    }
    return true;
  } catch {
    return false;
  }
};
