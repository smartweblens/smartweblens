// Single-Tab Session Boundary Guard (prevents the same account from being open in 2 tabs).
// Uses localStorage heartbeat + BroadcastChannel ping so it catches normal new tabs AND
// Chrome "Duplicate Tab", while releasing instantly on tab close, refresh (F5), or logout.

const LOCK_PREFIX = "swl_active_tab_";
const CHANNEL_NAME = "swl-tab-guard";
export const LOCK_TTL_MS = 6500;
export const HEARTBEAT_MS = 2000;

let memoryTabId = null;
let sharedChannel = null;

export const getTabId = () => {
  if (memoryTabId) return memoryTabId;
  memoryTabId = `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
  return memoryTabId;
};

const getLockKey = (userId) => `${LOCK_PREFIX}${String(userId || "").trim()}`;

const getChannel = () => {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return null;
  }
  if (!sharedChannel) {
    sharedChannel = new BroadcastChannel(CHANNEL_NAME);
  }
  return sharedChannel;
};

const readLock = (userId) => {
  if (typeof window === "undefined" || !userId) return null;
  try {
    const raw = window.localStorage.getItem(getLockKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.tabId || !Number.isFinite(Number(parsed.lastBeat))) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
};

const writeLock = (userId) => {
  if (typeof window === "undefined" || !userId) return;
  try {
    window.localStorage.setItem(
      getLockKey(userId),
      JSON.stringify({
        tabId: getTabId(),
        userId: String(userId),
        lastBeat: Date.now(),
      })
    );
  } catch {
    // Ignore storage errors
  }
};

export const isLockActiveByAnotherTab = (userId, nowMs = Date.now()) => {
  if (!userId) return false;
  const lock = readLock(userId);
  if (!lock) return false;
  if (lock.tabId === getTabId()) return false;
  return nowMs - Number(lock.lastBeat) < LOCK_TTL_MS;
};

export const releaseTabLock = (userId) => {
  if (typeof window === "undefined" || !userId) return;
  try {
    const lock = readLock(userId);
    if (lock && lock.tabId === getTabId()) {
      window.localStorage.removeItem(getLockKey(userId));
      const ch = getChannel();
      if (ch) {
        ch.postMessage({
          type: "TAB_RELEASED",
          userId: String(userId),
          tabId: getTabId(),
        });
      }
    }
  } catch {
    // Ignore storage/channel errors
  }
};

export const pingOtherActiveTab = (userId, timeoutMs = 180) => {
  if (typeof window === "undefined" || !userId) return Promise.resolve(false);
  if (isLockActiveByAnotherTab(userId)) return Promise.resolve(true);

  const ch = getChannel();
  if (!ch) return Promise.resolve(false);

  return new Promise((resolve) => {
    let settled = false;
    const myId = getTabId();
    const targetUser = String(userId);

    const onMessage = (event) => {
      const msg = event?.data;
      if (
        msg &&
        msg.type === "TAB_ALIVE" &&
        msg.userId === targetUser &&
        msg.tabId &&
        msg.tabId !== myId
      ) {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          ch.removeEventListener("message", onMessage);
          resolve(true);
        }
      }
    };

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        ch.removeEventListener("message", onMessage);
        resolve(false);
      }
    }, timeoutMs);

    ch.addEventListener("message", onMessage);
    ch.postMessage({
      type: "PING_TAB",
      userId: targetUser,
      fromTabId: myId,
    });
  });
};

export const claimTabLock = async (userId) => {
  if (typeof window === "undefined" || !userId) return { ok: true };
  const occupied = await pingOtherActiveTab(userId);
  if (occupied) {
    return {
      ok: false,
      error:
        "This account is already open in another browser tab. Please close the existing tab to continue here.",
    };
  }
  writeLock(userId);
  return { ok: true };
};

export const startActiveTabHeartbeat = (userId, { onConflict } = {}) => {
  if (typeof window === "undefined" || !userId) return () => {};
  const myId = getTabId();
  const targetUser = String(userId);
  const ch = getChannel();

  // Immediately write ownership
  writeLock(targetUser);

  const interval = setInterval(() => {
    const existing = readLock(targetUser);
    if (
      existing &&
      existing.tabId !== myId &&
      Date.now() - Number(existing.lastBeat) < LOCK_TTL_MS
    ) {
      if (typeof onConflict === "function") onConflict();
      return;
    }
    writeLock(targetUser);
  }, HEARTBEAT_MS);

  const onMessage = (event) => {
    const msg = event?.data;
    if (!msg) return;
    if (msg.type === "PING_TAB" && msg.userId === targetUser && msg.fromTabId !== myId) {
      ch?.postMessage({
        type: "TAB_ALIVE",
        userId: targetUser,
        tabId: myId,
      });
    }
  };

  const onStorage = (e) => {
    if (e.key !== getLockKey(targetUser) || !e.newValue) return;
    try {
      const next = JSON.parse(e.newValue);
      if (
        next &&
        next.tabId &&
        next.tabId !== myId &&
        Date.now() - Number(next.lastBeat) < LOCK_TTL_MS
      ) {
        if (typeof onConflict === "function") onConflict();
      }
    } catch {
      // Ignore malformed storage values
    }
  };

  const onVisibility = () => {
    if (document.visibilityState === "visible") {
      const existing = readLock(targetUser);
      if (!existing || existing.tabId === myId || Date.now() - Number(existing.lastBeat) >= LOCK_TTL_MS) {
        writeLock(targetUser);
      }
    }
  };

  const onPageHide = () => {
    releaseTabLock(targetUser);
  };

  ch?.addEventListener("message", onMessage);
  window.addEventListener("storage", onStorage);
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("pagehide", onPageHide);
  window.addEventListener("beforeunload", onPageHide);

  return () => {
    clearInterval(interval);
    ch?.removeEventListener("message", onMessage);
    window.removeEventListener("storage", onStorage);
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("pagehide", onPageHide);
    window.removeEventListener("beforeunload", onPageHide);
    releaseTabLock(targetUser);
  };
};

export const subscribeTabReleased = (userId, callback) => {
  if (typeof window === "undefined" || !userId || typeof callback !== "function") {
    return () => {};
  }
  const targetUser = String(userId);
  const ch = getChannel();

  const onMessage = (event) => {
    const msg = event?.data;
    if (msg && msg.type === "TAB_RELEASED" && msg.userId === targetUser) {
      callback();
    }
  };

  const onStorage = (e) => {
    if (e.key === getLockKey(targetUser) && !e.newValue) {
      callback();
    }
  };

  ch?.addEventListener("message", onMessage);
  window.addEventListener("storage", onStorage);
  return () => {
    ch?.removeEventListener("message", onMessage);
    window.removeEventListener("storage", onStorage);
  };
};
