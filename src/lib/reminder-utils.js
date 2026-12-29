// Shared reminder RBAC, visibility, due-time, snooze, and priority-based alarm synthesizer helpers.
import { isHrOrAdminUser } from "@/lib/chat-utils";

export const REMINDER_SOUND_KEY = "swl-reminder-sound";
export const REMINDER_SNOOZE_KEY = "swl-reminder-snoozed";
export const REMINDER_DISMISS_KEY = "swl-reminder-dismissed";
export const ALL_ASSIGNEE_ID = "all";
export const ALL_ASSIGNEE_LABEL = "All";
export const ALL_EMPLOYEES_ID = "all_employees";
export const ALL_EMPLOYEES_LABEL = "All Employees";
export const ALL_INTERNS_ID = "all_interns";
export const ALL_INTERNS_LABEL = "All Interns";

export const canAssignReminders = (session, state = {}) => {
  return isHrOrAdminUser(session, state);
};

export const isAllAssignee = (reminder) => {
  const id = String(reminder?.assignedToId || "").trim().toLowerCase();
  const label = String(reminder?.assignedTo || "").trim().toLowerCase();
  return id === "all" || label === "all" || label === "all (everyone)";
};

export const isAllEmployeesAssignee = (reminder) => {
  const id = String(reminder?.assignedToId || "").trim().toLowerCase();
  const label = String(reminder?.assignedTo || "").trim().toLowerCase();
  return id === "all_employees" || label === "all employees" || label === "employees only";
};

export const isAllInternsAssignee = (reminder) => {
  const id = String(reminder?.assignedToId || "").trim().toLowerCase();
  const label = String(reminder?.assignedTo || "").trim().toLowerCase();
  return id === "all_interns" || label === "all interns" || label === "interns only";
};

export const isGroupAssignee = (reminder) => {
  return (
    isAllAssignee(reminder) ||
    isAllEmployeesAssignee(reminder) ||
    isAllInternsAssignee(reminder)
  );
};

export const getReminderScopeLabel = (reminder) => {
  if (isAllAssignee(reminder)) return "All (Everyone)";
  if (isAllEmployeesAssignee(reminder)) return "All Employees";
  if (isAllInternsAssignee(reminder)) return "All Interns";
  return reminder?.assignedTo || "Personal";
};

export const isReminderVisibleToUser = (reminder, session, state = {}) => {
  if (!reminder || !session) return false;
  if (canAssignReminders(session, state)) return true;
  if (isAllAssignee(reminder)) return true;
  if (isAllEmployeesAssignee(reminder)) return session.userType === "employee";
  if (isAllInternsAssignee(reminder)) return session.userType === "intern";
  if (reminder.assignedToId && reminder.assignedToId === session.id) return true;
  if (reminder.createdById && reminder.createdById === session.id) return true;
  // Legacy fallback (reminders created before assignedToId existed)
  if (
    !reminder.assignedToId &&
    reminder.assignedTo &&
    session.name &&
    String(reminder.assignedTo).trim().toLowerCase() ===
      String(session.name).trim().toLowerCase()
  ) {
    return true;
  }
  return false;
};

export const isReminderDoneForUser = (reminder, userId) => {
  if (!reminder) return false;
  if (isGroupAssignee(reminder)) {
    return Boolean(
      userId && Array.isArray(reminder.doneByIds) && reminder.doneByIds.includes(userId)
    );
  }
  return Boolean(reminder.done);
};

export const getReminderDueTimestamp = (reminder) => {
  const dateStr = String(reminder?.date || "").trim();
  const timeStr = String(reminder?.time || "").trim() || "00:00";
  const dMatch = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!dMatch) return NaN;
  const tMatch = timeStr.match(/^(\d{1,2}):(\d{2})/);
  const year = Number(dMatch[1]);
  const month = Number(dMatch[2]);
  const day = Number(dMatch[3]);
  const hour = tMatch ? Number(tMatch[1]) : 0;
  const minute = tMatch ? Number(tMatch[2]) : 0;
  return new Date(year, month - 1, day, hour, minute, 0, 0).getTime();
};

export const getReminderPriorityRank = (priority) => {
  const p = String(priority || "Medium").toLowerCase();
  if (p === "high") return 3;
  if (p === "medium") return 2;
  return 1;
};

export const getAlarmRepeatMs = (priority) => {
  const p = String(priority || "Medium").toLowerCase();
  if (p === "high") return 1300;
  if (p === "medium") return 2300;
  return 3800; // Low still repeats softly until user clicks Stop Alarm
};

export const getReminderAlarmKey = (reminder) => {
  const dueTs = getReminderDueTimestamp(reminder);
  return `${reminder?.id || ""}_${Number.isFinite(dueTs) ? dueTs : 0}`;
};

// ── Local snooze & dismiss storage (browser-side, per user) ──
const readJsonMap = (key) => {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
};

const writeJsonMap = (key, value) => {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage errors
  }
};

export const getSnoozedMap = () => readJsonMap(REMINDER_SNOOZE_KEY);

export const snoozeReminderLocal = (reminder, minutes = 5) => {
  if (!reminder?.id) return 0;
  const until = Date.now() + minutes * 60 * 1000;
  const map = getSnoozedMap();
  map[getReminderAlarmKey(reminder)] = until;
  writeJsonMap(REMINDER_SNOOZE_KEY, map);
  return until;
};

export const getDismissedMap = () => readJsonMap(REMINDER_DISMISS_KEY);

export const dismissReminderLocal = (reminder) => {
  if (!reminder?.id) return;
  const map = getDismissedMap();
  map[getReminderAlarmKey(reminder)] = Date.now();
  // Prune old entries beyond 7 days
  const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
  for (const [k, v] of Object.entries(map)) {
    if (Number(v) < cutoff) delete map[k];
  }
  writeJsonMap(REMINDER_DISMISS_KEY, map);
};

export const clearReminderLocalFlags = (reminder) => {
  if (!reminder?.id) return;
  const key = getReminderAlarmKey(reminder);
  const s = getSnoozedMap();
  if (s[key]) {
    delete s[key];
    writeJsonMap(REMINDER_SNOOZE_KEY, s);
  }
  const d = getDismissedMap();
  if (d[key]) {
    delete d[key];
    writeJsonMap(REMINDER_DISMISS_KEY, d);
  }
};

export const isReminderSoundEnabled = () => {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(REMINDER_SOUND_KEY) !== "false";
  } catch {
    return true;
  }
};

export const setReminderSoundEnabled = (enabled) => {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(REMINDER_SOUND_KEY, enabled ? "true" : "false");
  } catch {
    // Ignore storage errors
  }
};

// ── Custom Reminder Alarm MP3 (/reminder-alarm.mp3) with instant stop & Web Audio fallback ──
export const REMINDER_ALARM_AUDIO_URL = "/reminder-alarm.mp3";

let alarmAudioEl = null;
let alarmAudioUnlocked = false;
let alarmAudioCtx = null;
let alarmLoopTimer = null;
let alarmLoopKey = "";
let activeOscillators = new Set();

const getPriorityVolume = (priority = "Medium") => {
  const p = String(priority || "Medium").toLowerCase();
  if (p === "high") return 1.0;
  if (p === "medium") return 0.72;
  return 0.42;
};

const getAlarmAudioElement = () => {
  if (typeof window === "undefined" || typeof Audio === "undefined") return null;
  if (!alarmAudioEl) {
    alarmAudioEl = new Audio(REMINDER_ALARM_AUDIO_URL);
    alarmAudioEl.preload = "auto";
    alarmAudioEl.loop = true;
  }
  return alarmAudioEl;
};

const getAlarmAudioCtx = () => {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!alarmAudioCtx) {
    alarmAudioCtx = new Ctx();
  }
  return alarmAudioCtx;
};

export const unlockReminderAudio = () => {
  try {
    const el = getAlarmAudioElement();
    if (el && !alarmAudioUnlocked) {
      alarmAudioUnlocked = true;
      const prevMuted = el.muted;
      el.muted = true;
      const p = el.play();
      if (p && typeof p.then === "function") {
        p.then(() => {
          el.pause();
          el.currentTime = 0;
          el.muted = prevMuted;
        }).catch(() => {
          el.muted = prevMuted;
        });
      } else {
        el.pause();
        el.currentTime = 0;
        el.muted = prevMuted;
      }
    }
    const ctx = getAlarmAudioCtx();
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
  } catch {
    // Ignore unsupported audio contexts
  }
};

const playTone = (ctx, freq, startOffset, duration, volume, type = "sine") => {
  const start = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  activeOscillators.add(osc);
  osc.onended = () => {
    activeOscillators.delete(osc);
  };
  osc.start(start);
  osc.stop(start + duration + 0.03);
};

const playSynthFallback = (priority = "Medium") => {
  try {
    const ctx = getAlarmAudioCtx();
    if (!ctx) return false;
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    const p = String(priority || "Medium").toLowerCase();
    if (p === "high") {
      playTone(ctx, 1046.5, 0.0, 0.11, 0.28, "triangle");
      playTone(ctx, 1396.91, 0.11, 0.11, 0.3, "triangle");
      playTone(ctx, 1046.5, 0.23, 0.11, 0.28, "triangle");
      playTone(ctx, 1396.91, 0.34, 0.13, 0.3, "triangle");
    } else if (p === "medium") {
      playTone(ctx, 659.25, 0.0, 0.16, 0.22, "triangle");
      playTone(ctx, 880, 0.15, 0.2, 0.24, "sine");
    } else {
      playTone(ctx, 523.25, 0.0, 0.26, 0.14, "sine");
      playTone(ctx, 659.25, 0.22, 0.32, 0.15, "sine");
    }
    return true;
  } catch {
    return false;
  }
};

export const playReminderAlarm = ({ priority = "Medium", force = false } = {}) => {
  if (typeof window === "undefined") return false;
  if (!force && !isReminderSoundEnabled()) return false;
  try {
    const el = getAlarmAudioElement();
    if (el) {
      el.loop = false;
      el.muted = false;
      el.volume = getPriorityVolume(priority);
      el.currentTime = 0;
      const p = el.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {
          playSynthFallback(priority);
        });
      }
      return true;
    }
    return playSynthFallback(priority);
  } catch {
    return playSynthFallback(priority);
  }
};

export const stopAlarmLoop = () => {
  if (alarmLoopTimer) {
    clearInterval(alarmLoopTimer);
    alarmLoopTimer = null;
  }
  alarmLoopKey = "";
  if (alarmAudioEl) {
    try {
      alarmAudioEl.pause();
      alarmAudioEl.currentTime = 0;
    } catch {
      // Ignore audio pause errors
    }
  }
  activeOscillators.forEach((osc) => {
    try {
      osc.stop();
      osc.disconnect();
    } catch {
      // Already stopped
    }
  });
  activeOscillators.clear();
};

const startSynthFallbackLoop = (priority, force) => {
  if (alarmLoopTimer) return;
  playSynthFallback(priority);
  const repeatMs = getAlarmRepeatMs(priority);
  alarmLoopTimer = setInterval(() => {
    if (!force && !isReminderSoundEnabled()) {
      stopAlarmLoop();
      return;
    }
    playSynthFallback(priority);
  }, repeatMs);
};

export const startAlarmLoop = ({ key = "default", priority = "Medium", force = false } = {}) => {
  if (typeof window === "undefined") return false;
  if (!force && !isReminderSoundEnabled()) {
    stopAlarmLoop();
    return false;
  }
  const loopId = `${key}::${priority}::${force ? "force" : "auto"}`;
  if (alarmLoopKey === loopId) {
    // Already actively ringing for this alarm
    if (alarmAudioEl && !alarmAudioEl.paused) return true;
    if (alarmLoopTimer) return true;
  }

  stopAlarmLoop();
  alarmLoopKey = loopId;

  const el = getAlarmAudioElement();
  if (el) {
    try {
      el.loop = true;
      el.muted = false;
      el.volume = getPriorityVolume(priority);
      el.currentTime = 0;
      const playPromise = el.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {
          // Only fall back if this alarm loop is still the active one
          if (alarmLoopKey === loopId) {
            startSynthFallbackLoop(priority, force);
          }
        });
      }
      return true;
    } catch {
      startSynthFallbackLoop(priority, force);
      return true;
    }
  }

  startSynthFallbackLoop(priority, force);
  return true;
};
