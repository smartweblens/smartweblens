"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Inbox,
  MessageSquare,
  Bell,
  AlarmClock,
  FileText,
  Users,
  GraduationCap,
  Award,
  CalendarCheck,
  Wallet,
  CheckSquare,
  ClipboardList,
  FileSpreadsheet,
  Activity,
  Settings,
  LogOut,
  Search,
  Sun,
  Moon,
  Menu,
  X,
  CheckCircle2,
  Lock,
  Ban,
  ShieldOff,
  Trash2,
  Volume2,
  VolumeX,
  AlertTriangle,
  CheckCheck,
  UserCheck,
  Clock,
} from "lucide-react";
import { gsap, useGSAP } from "@/lib/gsap";
import {
  ADMIN_MODULES,
  canAccess,
  clearRevokedState,
  formatDate,
  formatTime,
  getInitials,
  hydrateAdminSession,
  logoutUser,
  markNoticesReadOnServer,
  refreshAdminState,
  setAdminTheme,
  syncNoticesOnly,
  syncRemindersOnly,
  toggleReminderDoneOnServer,
  useAdminDB,
  useAdminMeta,
  useAdminSession,
  useAdminTheme,
} from "@/lib/admin-store";
import {
  isNoticeReadByUser,
  isNoticeSoundEnabled,
  isNoticeTargetedToSpecificPeople,
  isNoticeVisibleToUser,
  isUrgentNotice,
  playNoticeTone,
  setNoticeSoundEnabled,
  unlockNoticeAudio,
} from "@/lib/notice-utils";
import {
  clearReminderLocalFlags,
  dismissReminderLocal,
  getDismissedMap,
  getReminderAlarmKey,
  getReminderDueTimestamp,
  getReminderPriorityRank,
  getReminderScopeLabel,
  getSnoozedMap,
  isReminderDoneForUser,
  isReminderVisibleToUser,
  snoozeReminderLocal,
  startAlarmLoop,
  stopAlarmLoop,
  unlockReminderAudio,
} from "@/lib/reminder-utils";
import {
  claimTabLock,
  startActiveTabHeartbeat,
  subscribeTabReleased,
} from "@/lib/tab-guard";
import OverviewTab from "@/components/admin/OverviewTab";
import BlogTab from "@/components/admin/BlogTab";
import PeopleTab from "@/components/admin/PeopleTab";
import DocumentsTab, { MyDocumentsView } from "@/components/admin/DocumentsTab";
import { LeadsTab, ChatTab } from "@/components/admin/LeadsChatTab";
import { NoticesTab, RemindersTab } from "@/components/admin/NoticesRemindersTab";
import { AttendanceTab, SalaryTab } from "@/components/admin/AttendanceSalaryTab";
import WorkTab from "@/components/admin/WorkTab";
import QuotationTab from "@/components/admin/QuotationTab";
import InvoiceTab from "@/components/admin/InvoiceTab";
import { ActivityTab, SettingsTab } from "@/components/admin/ActivitySettingsTab";
import TrashTab from "@/components/admin/TrashTab";
import CommandPalette from "@/components/admin/CommandPalette";

const ICONS = {
  overview: LayoutDashboard,
  leads: Inbox,
  chat: MessageSquare,
  notices: Bell,
  reminders: AlarmClock,
  blogs: FileText,
  employees: Users,
  interns: GraduationCap,
  documents: Award,
  my_documents: Award,
  attendance: CalendarCheck,
  salary: Wallet,
  work: CheckSquare,
  quotations: ClipboardList,
  invoices: FileSpreadsheet,
  activity: Activity,
  trash: Trash2,
  settings: Settings,
};

const getAdminLoginPath = () =>
  typeof window !== "undefined" &&
  window.location.hostname.toLowerCase().startsWith("admin.")
    ? "/"
    : "/swladmin";

export default function DashboardShell({ portalMode = "admin" }) {
  const router = useRouter();
  const rootRef = useRef(null);
  const db = useAdminDB();
  const session = useAdminSession();
  const meta = useAdminMeta();
  const theme = useAdminTheme();

  const [activeTab, setActiveTab] = useState(() => {
    if (typeof window === "undefined") return "overview";
    const params = new URLSearchParams(window.location.search);
    return params.get("tab") || "overview";
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [activeGroupId, setActiveGroupId] = useState("grp_general");
  const [quickDoc, setQuickDoc] = useState(null);
  const [invoicePrefill, setInvoicePrefill] = useState(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [soundOn, setSoundOn] = useState(() => isNoticeSoundEnabled());
  const notifRef = useRef(null);
  const seenNoticeIdsRef = useRef(null);
  const initializedNoticesRef = useRef(false);
  const [activeAlarm, setActiveAlarm] = useState(null);
  const desktopNotifiedAlarmRef = useRef(new Set());
  const visibleRemindersRef = useRef([]);
  const sessionIdRef = useRef(null);
  const [tabGuardStatus, setTabGuardStatus] = useState("checking"); // "checking" | "owned" | "blocked"
  const [otherTabClosed, setOtherTabClosed] = useState(false);

  const mounted = meta.loaded;

  // Sync active tab with browser URL (?tab=...) so Back/Forward navigates tabs instead of leaving to login
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      const next = params.get("tab") || "overview";
      setActiveTab(next);
      setSidebarOpen(false);
      if (next !== "documents") setQuickDoc(null);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // Hydrate authenticated session & live Supabase state on mount
  useEffect(() => {
    hydrateAdminSession();
  }, []);

  // Single-Tab Session Boundary: ensure only ONE tab runs this account at a time
  useEffect(() => {
    if (!mounted || !session?.id) return;
    let active = true;
    let stopHeartbeat = () => {};

    claimTabLock(session.id).then((res) => {
      if (!active) return;
      if (!res.ok) {
        stopAlarmLoop();
        setTabGuardStatus("blocked");
        setOtherTabClosed(false);
        return;
      }
      setTabGuardStatus("owned");
      setOtherTabClosed(false);
      stopHeartbeat = startActiveTabHeartbeat(session.id, {
        onConflict: () => {
          stopAlarmLoop();
          setTabGuardStatus("blocked");
        },
      });
    });

    return () => {
      active = false;
      stopHeartbeat();
    };
  }, [mounted, session?.id]);

  // Listen for the other tab closing/logging out while blocked
  useEffect(() => {
    if (tabGuardStatus !== "blocked" || !session?.id) return;
    return subscribeTabReleased(session.id, () => {
      setOtherTabClosed(true);
    });
  }, [tabGuardStatus, session?.id]);

  // Live Supabase sync & audio unlock (ONLY active in the owning tab)
  useEffect(() => {
    if (tabGuardStatus !== "owned") return;
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        refreshAdminState();
      }
    }, 7000);
    // Ultra-lightweight 2s notices sync so Bell badge, tone & urgent popup fire on ANY tab
    const noticeInterval = setInterval(() => {
      if (document.visibilityState === "visible") {
        syncNoticesOnly();
      }
    }, 2000);
    // Ultra-lightweight 2.5s reminders sync so priority alarms ring on ANY tab
    const reminderInterval = setInterval(() => {
      if (document.visibilityState === "visible") {
        syncRemindersOnly();
      }
    }, 2500);
    const onFocus = () => {
      refreshAdminState();
      syncNoticesOnly();
      syncRemindersOnly();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        refreshAdminState();
        syncNoticesOnly();
        syncRemindersOnly();
      }
    };
    const onUnlockAudio = () => {
      unlockNoticeAudio();
      unlockReminderAudio();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pointerdown", onUnlockAudio, { once: true });
    window.addEventListener("keydown", onUnlockAudio, { once: true });
    return () => {
      clearInterval(interval);
      clearInterval(noticeInterval);
      clearInterval(reminderInterval);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointerdown", onUnlockAudio);
      window.removeEventListener("keydown", onUnlockAudio);
    };
  }, [tabGuardStatus]);

  // Close Bell notification popover on outside click
  useEffect(() => {
    if (!notifOpen) return;
    const onClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [notifOpen]);

  // Redirect unauthenticated users or cross-portal URL access (keep revoked notice visible until user clicks Login)
  useEffect(() => {
    if (!mounted) return;
    if (meta.revoked) return;
    if (!session) {
      router.replace(portalMode === "team" ? "/login" : getAdminLoginPath());
      return;
    }
    if (portalMode === "admin" && session.userType !== "admin") {
      router.replace("/portal");
    }
  }, [mounted, session, meta.revoked, router, portalMode]);

  // Global Cmd+K / Ctrl+K shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setCmdOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? "" : curr));
    }, 3000);
  };

  // GSAP smooth content switch animation
  useGSAP(
    () => {
      if (!mounted || !session) return;
      gsap.fromTo(
        ".swld-panel-anim",
        { opacity: 0, y: 12 },
        { opacity: 1, y: 0, duration: 0.35, ease: "swlSnap", clearProps: "transform,opacity" }
      );
    },
    { scope: rootRef, dependencies: [activeTab, mounted] }
  );

  // Build grouped visible sidebar modules based on RBAC permissions
  const groupedModules = useMemo(() => {
    const allowed = ADMIN_MODULES.filter((m) => canAccess(session, m.id));
    const groups = [];
    allowed.forEach((m) => {
      let g = groups.find((x) => x.name === m.group);
      if (!g) {
        g = { name: m.group, items: [] };
        groups.push(g);
      }
      g.items.push(m);
    });
    // Always provide personal "My Documents" tab for Employees & Interns
    if (session && session.userType !== "admin") {
      let peopleGroup = groups.find((x) => x.name === "People");
      if (!peopleGroup) {
        peopleGroup = { name: "People", items: [] };
        groups.push(peopleGroup);
      }
      peopleGroup.items.unshift({
        id: "my_documents",
        label: "My Documents",
        group: "People",
      });
    }
    return groups;
  }, [session]);

  const effectiveTab = useMemo(() => {
    if (activeTab === "my_documents" && session && session.userType !== "admin") {
      return "my_documents";
    }
    if (canAccess(session, activeTab)) return activeTab;
    return ADMIN_MODULES.find((m) => canAccess(session, m.id))?.id || "overview";
  }, [session, activeTab]);

  const visibleNotices = useMemo(() => {
    if (!session?.id) return [];
    return [...(db.notices || [])]
      .filter((n) => isNoticeVisibleToUser(n, session, db))
      .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  }, [db, session]);

  const unreadNotices = useMemo(() => {
    if (!session?.id) return [];
    return visibleNotices.filter((n) => !isNoticeReadByUser(n, session.id));
  }, [visibleNotices, session]);

  const unreadUrgentNotices = useMemo(() => {
    return unreadNotices.filter((n) => isUrgentNotice(n));
  }, [unreadNotices]);

  const activeUrgentPopup = unreadUrgentNotices[0] || null;

  // Detect newly arrived notices in real time -> play alert tone & show toast
  useEffect(() => {
    if (!mounted || !session?.id) {
      seenNoticeIdsRef.current = null;
      initializedNoticesRef.current = false;
      return;
    }

    const currentIds = new Set(visibleNotices.map((n) => n.id));
    if (!initializedNoticesRef.current) {
      seenNoticeIdsRef.current = currentIds;
      initializedNoticesRef.current = true;
      return;
    }

    const prevSeen = seenNoticeIdsRef.current || new Set();
    const newlyArrivedUnread = visibleNotices.filter(
      (n) => !prevSeen.has(n.id) && !isNoticeReadByUser(n, session.id)
    );
    seenNoticeIdsRef.current = currentIds;

    if (newlyArrivedUnread.length > 0) {
      const hasUrgent = newlyArrivedUnread.some((n) => isUrgentNotice(n));
      playNoticeTone({ urgent: hasUrgent });
      const latest = newlyArrivedUnread[0];
      setToast(
        hasUrgent
          ? `Urgent Notice: ${latest.title}`
          : `New Notice: ${latest.title}`
      );
      setTimeout(() => setToast(""), 4200);
    }
  }, [mounted, session, visibleNotices]);

  const toggleNoticeSound = () => {
    setSoundOn((prev) => {
      const next = !prev;
      setNoticeSoundEnabled(next);
      if (next) playNoticeTone({ urgent: false, force: true });
      notify(next ? "Notice sound alerts enabled" : "Notice sound alerts muted");
      return next;
    });
  };

  const visibleReminders = useMemo(() => {
    if (!session?.id) return [];
    return (db.reminders || []).filter((r) =>
      isReminderVisibleToUser(r, session, db)
    );
  }, [db, session]);

  const pendingRemindersCount = useMemo(() => {
    if (!session?.id) return 0;
    return visibleReminders.filter((r) => !isReminderDoneForUser(r, session.id)).length;
  }, [visibleReminders, session]);

  // Keep refs updated for the 1-second global alarm engine
  useEffect(() => {
    visibleRemindersRef.current = visibleReminders;
    sessionIdRef.current = session?.id || null;
  }, [visibleReminders, session]);

  // Global Priority-Based Reminder Alarm Engine (runs ONLY in the owning tab)
  useEffect(() => {
    if (!mounted || !session?.id || tabGuardStatus !== "owned") return;
    const MAX_OVERDUE_ALARM_MS = 24 * 60 * 60 * 1000;

    const alarmTimer = setInterval(() => {
      const uid = sessionIdRef.current;
      if (!uid) return;
      const now = Date.now();
      const snoozed = getSnoozedMap();
      const dismissed = getDismissedMap();

      const dueList = visibleRemindersRef.current
        .filter((r) => {
          if (!r || !r.id) return false;
          if (isReminderDoneForUser(r, uid)) return false;
          const dueTs = getReminderDueTimestamp(r);
          if (!Number.isFinite(dueTs)) return false;
          if (dueTs > now) return false;
          if (now - dueTs > MAX_OVERDUE_ALARM_MS) return false;
          const key = getReminderAlarmKey(r);
          if (dismissed[key]) return false;
          const snoozeUntil = Number(snoozed[key] || 0);
          if (snoozeUntil > now) return false;
          return true;
        })
        .sort((a, b) => {
          const pr = getReminderPriorityRank(b.priority) - getReminderPriorityRank(a.priority);
          if (pr !== 0) return pr;
          return (getReminderDueTimestamp(a) || 0) - (getReminderDueTimestamp(b) || 0);
        });

      if (dueList.length === 0) {
        stopAlarmLoop();
        setActiveAlarm((prev) => (prev ? null : prev));
        return;
      }

      const target = dueList[0];
      const key = getReminderAlarmKey(target);
      const priority = String(target.priority || "Medium");

      // Fire native desktop notification once per reminder trigger
      if (
        typeof window !== "undefined" &&
        "Notification" in window &&
        Notification.permission === "granted" &&
        !desktopNotifiedAlarmRef.current.has(key)
      ) {
        desktopNotifiedAlarmRef.current.add(key);
        try {
          new Notification(`${priority} Priority Reminder`, {
            body: `${target.title} (${target.date} ${target.time})`,
          });
        } catch {
          // Ignore browser notification errors
        }
      }

      // Start continuous repeating alarm ringtone matching reminder priority
      setActiveAlarm((prev) => (prev?.key === key ? prev : { key, reminder: target }));
      startAlarmLoop({ key, priority });
    }, 1000);

    return () => {
      clearInterval(alarmTimer);
      stopAlarmLoop();
    };
  }, [mounted, session?.id, tabGuardStatus]);

  const handleDismissAlarm = (reminder) => {
    stopAlarmLoop();
    if (reminder) dismissReminderLocal(reminder);
    setActiveAlarm(null);
    notify("Alarm stopped");
  };

  const handleSnoozeAlarm = (reminder, minutes = 5) => {
    stopAlarmLoop();
    if (reminder) snoozeReminderLocal(reminder, minutes);
    setActiveAlarm(null);
    notify(`Alarm snoozed for ${minutes} minutes`);
  };

  const handleCompleteAlarm = (reminder) => {
    stopAlarmLoop();
    if (reminder) {
      clearReminderLocalFlags(reminder);
      toggleReminderDoneOnServer(reminder.id, true);
    }
    setActiveAlarm(null);
    notify("Reminder marked as done!");
  };

  const badges = {
    leads: (db.leads || []).filter((l) => l.status === "New").length,
    reminders: pendingRemindersCount,
    notices: unreadNotices.length,
    work: (db.tasks || []).filter((t) => t.status !== "Done").length,
    quotations: (db.quotations || []).filter((q) => q.status === "Draft" || q.status === "Sent").length,
    invoices: (db.invoices || []).filter((i) => i.status !== "Paid").length,
    trash: (db.trash || []).length,
  };

  const pushTabUrl = (tab) => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    const current = url.searchParams.get("tab") || "overview";
    if (current === tab) return;
    if (tab === "overview") {
      url.searchParams.delete("tab");
    } else {
      url.searchParams.set("tab", tab);
    }
    window.history.pushState({ tab }, "", `${url.pathname}${url.search}${url.hash}`);
  };

  const navigate = (tab) => {
    setActiveTab(tab);
    setSidebarOpen(false);
    if (tab !== "documents") setQuickDoc(null);
    pushTabUrl(tab);
  };

  const handleQuickDoc = (type, person, roleType) => {
    setQuickDoc({ type, person, roleType, _ts: Date.now() });
    setActiveTab("documents");
    pushTabUrl("documents");
  };

  const handleOpenChatGroup = (groupId) => {
    setActiveGroupId(groupId);
    setActiveTab("chat");
    pushTabUrl("chat");
  };

  const handleLogout = async () => {
    const target = session?.userType === "admin" ? getAdminLoginPath() : "/login";
    await logoutUser();
    router.replace(target);
  };

  const toggleTheme = () => {
    setAdminTheme(theme === "dark" ? "light" : "dark");
  };

  if (meta.revoked) {
    const isBlocked = meta.revoked.status === "Blocked" || meta.revoked.status === "Blacklisted";
    const isBlacklisted = meta.revoked.status === "Blacklisted";
    const isSuspended = meta.revoked.status === "Suspended";
    const accent = isBlocked ? "#dc2626" : isSuspended ? "#d97706" : "#475569";
    const accentBg = isBlocked ? "#fef2f2" : isSuspended ? "#fffbeb" : "#f1f5f9";
    const accentBorder = isBlocked ? "#fecaca" : isSuspended ? "#fde68a" : "#cbd5e1";
    const Icon = isBlocked ? ShieldOff : isSuspended ? Ban : Lock;
    const title = isBlacklisted
      ? "Logged Out — Account Blacklisted"
      : isBlocked
      ? "Logged Out — Account Blocked"
      : isSuspended
      ? "Logged Out — Account Suspended"
      : `Logged Out — Account ${meta.revoked.status || "Inactive"}`;

    return (
      <div
        className="swld-app"
        data-theme={theme}
        style={{ alignItems: "center", justifyContent: "center", padding: 20 }}
      >
        <div
          className="swld-card"
          style={{
            maxWidth: 460,
            width: "100%",
            textAlign: "center",
            padding: "36px 28px",
            border: `1px solid ${accentBorder}`,
          }}
        >
          <div
            style={{
              width: 60,
              height: 60,
              borderRadius: "50%",
              background: accentBg,
              color: accent,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 16px",
              border: `1px solid ${accentBorder}`,
            }}
          >
            <Icon size={28} />
          </div>
          <h1
            style={{
              margin: "0 0 10px",
              fontSize: 21,
              fontWeight: 800,
              color: "var(--d-heading)",
              fontFamily: "var(--font-head)",
            }}
          >
            {title}
          </h1>
          <p
            style={{
              margin: "0 0 16px",
              fontSize: 14,
              lineHeight: 1.6,
              color: "var(--d-muted)",
            }}
          >
            {isBlocked
              ? "You have been immediately logged out because your account was blocked by the administrator."
              : isSuspended
              ? "You have been immediately logged out because your account was suspended by the administrator."
              : meta.revoked.message || "You have been logged out because your account is no longer active."}
          </p>
          {meta.revoked.reason && (
            <div
              style={{
                textAlign: "left",
                padding: "12px 14px",
                borderRadius: 10,
                background: accentBg,
                border: `1px solid ${accentBorder}`,
                marginBottom: 20,
                fontSize: 13.5,
                lineHeight: 1.55,
                color: accent,
              }}
            >
              <div style={{ fontSize: 11, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 4 }}>
                Reason
              </div>
              <div style={{ fontWeight: 600, color: "#0f172a" }}>{meta.revoked.reason}</div>
            </div>
          )}
          <button
            type="button"
            className="swld-btn swld-btn-primary"
            style={{ width: "100%", justifyContent: "center" }}
            onClick={() => {
              const params = new URLSearchParams();
              if (meta.revoked.status) params.set("status", meta.revoked.status);
              if (meta.revoked.reason) params.set("reason", meta.revoked.reason);
              const target =
                portalMode === "team"
                  ? `/login${params.toString() ? `?${params.toString()}` : ""}`
                  : getAdminLoginPath();
              clearRevokedState();
              router.replace(target);
            }}
          >
            Return to Login Page
          </button>
        </div>
      </div>
    );
  }

  if (!mounted || !session || tabGuardStatus === "checking") {
    return (
      <div
        className="swld-app"
        data-theme={theme}
        style={{ alignItems: "center", justifyContent: "center" }}
      >
        <div style={{ textAlign: "center", color: "var(--d-muted)" }}>
          <Lock size={28} style={{ color: "var(--d-teal)", margin: "0 auto 10px" }} />
          <div style={{ fontSize: 13.5, fontWeight: 600 }}>Checking session...</div>
        </div>
      </div>
    );
  }

  if (tabGuardStatus === "blocked") {
    return (
      <div
        className="swld-app"
        data-theme={theme}
        style={{
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
        }}
      >
        <div
          className="swld-card"
          style={{
            maxWidth: 460,
            width: "100%",
            textAlign: "center",
            padding: "32px 28px",
          }}
        >
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: "50%",
              background: "var(--d-warn-soft, #fef3c7)",
              color: "#d97706",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 16px",
            }}
          >
            <ShieldOff size={26} />
          </div>
          <h2
            style={{
              fontFamily: "var(--font-head)",
              fontSize: 20,
              fontWeight: 800,
              color: "var(--d-heading)",
              marginBottom: 8,
            }}
          >
            Account Already Open in Another Tab
          </h2>
          <p
            style={{
              fontSize: 13.5,
              lineHeight: 1.6,
              color: "var(--d-muted)",
              marginBottom: 18,
            }}
          >
            <strong>{session.name}</strong> is currently active in another browser tab. For security, only one tab can be logged in with this account at a time. Please close the other tab to continue here.
          </p>
          {otherTabClosed && (
            <div
              style={{
                padding: "9px 12px",
                borderRadius: 10,
                background: "var(--d-soft)",
                border: "1px solid var(--d-teal)",
                color: "var(--d-teal-text)",
                fontSize: 12.5,
                fontWeight: 600,
                marginBottom: 16,
              }}
            >
              The other tab has been closed. Click Try Again to continue.
            </div>
          )}
          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
            <button
              type="button"
              className="swld-btn swld-btn-primary"
              style={{ flex: 1, justifyContent: "center" }}
              onClick={async () => {
                setTabGuardStatus("checking");
                const res = await claimTabLock(session.id);
                if (res.ok) {
                  setTabGuardStatus("owned");
                  setOtherTabClosed(false);
                } else {
                  setTabGuardStatus("blocked");
                }
              }}
            >
              Try Again
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeMeta =
    effectiveTab === "my_documents"
      ? { id: "my_documents", label: "My Documents" }
      : ADMIN_MODULES.find((m) => m.id === effectiveTab);
  const dueReminders = pendingRemindersCount;

  return (
    <div className="swld-app" data-theme={theme} ref={rootRef}>
      <div
        className={`swld-overlay ${sidebarOpen ? "open" : ""}`}
        onClick={() => setSidebarOpen(false)}
      />

      {/* Sidebar */}
      <aside className={`swld-sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="swld-sidebar-brand">
          <div className="swld-brand-pill">
            <img src="/swl2.PNG?v=3" alt="SmartWebLens" />
          </div>
          <button
            type="button"
            className="swld-icon-btn swld-mobile-toggle"
            style={{ width: 32, height: 32 }}
            onClick={() => setSidebarOpen(false)}
          >
            <X size={16} />
          </button>
        </div>

        <nav className="swld-nav-scroll" aria-label="Admin Navigation">
          {groupedModules.map((group) => (
            <div key={group.name}>
              <div className="swld-nav-group-label">{group.name}</div>
              {group.items.map((item) => {
                const Icon = ICONS[item.id] || LayoutDashboard;
                const badgeCount = badges[item.id];
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`swld-nav-item ${effectiveTab === item.id ? "active" : ""}`}
                    onClick={() => navigate(item.id)}
                  >
                    <span className="swld-nav-item-left">
                      <Icon size={16} />
                      <span>{item.label}</span>
                    </span>
                    {badgeCount > 0 && <span className="swld-nav-badge">{badgeCount}</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="swld-sidebar-footer">
          <div className="swld-user-mini">
            <span className="swld-avatar sm">{getInitials(session.name)}</span>
            <div className="swld-user-meta">
              <div className="swld-user-name">{session.name}</div>
              <div className="swld-user-role">{session.role}</div>
            </div>
          </div>
          <button
            type="button"
            className="swld-btn swld-btn-danger"
            style={{ width: "100%" }}
            onClick={handleLogout}
          >
            <LogOut size={15} /> Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="swld-main">
        <header className="swld-topbar">
          <div className="swld-topbar-left">
            <button
              type="button"
              className="swld-icon-btn swld-mobile-toggle"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={18} />
            </button>
            <div>
              <h1 className="swld-page-title">{activeMeta?.label || "Control Center"}</h1>
            </div>
          </div>

          <div className="swld-topbar-right">
            <button
              type="button"
              className="swld-cmd-btn"
              onClick={() => setCmdOpen(true)}
              title="Quick Search (Cmd/Ctrl + K)"
            >
              <Search size={14} />
              <span>Quick Search...</span>
              <kbd>⌘K</kbd>
            </button>

            <div ref={notifRef} style={{ position: "relative" }}>
              <button
                type="button"
                className="swld-icon-btn"
                onClick={() => setNotifOpen((prev) => !prev)}
                title={
                  unreadNotices.length > 0
                    ? `${unreadNotices.length} unread notice${unreadNotices.length === 1 ? "" : "s"}`
                    : "Notifications & Notices"
                }
                aria-label="Notifications"
              >
                <Bell size={17} />
                {unreadNotices.length > 0 ? (
                  <span
                    style={{
                      position: "absolute",
                      top: -4,
                      right: -4,
                      minWidth: 18,
                      height: 18,
                      padding: "0 5px",
                      borderRadius: 999,
                      background: unreadUrgentNotices.length > 0 ? "#dc2626" : "#075b62",
                      color: "#fff",
                      fontSize: 10,
                      fontWeight: 800,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      lineHeight: 1,
                      border: "2px solid var(--d-bg-elev)",
                    }}
                  >
                    {unreadNotices.length > 9 ? "9+" : unreadNotices.length}
                  </span>
                ) : (
                  dueReminders > 0 && <span className="swld-dot-ping" />
                )}
              </button>

              {notifOpen && (
                <div
                  style={{
                    position: "absolute",
                    top: "calc(100% + 10px)",
                    right: 0,
                    width: 350,
                    maxWidth: "calc(100vw - 24px)",
                    borderRadius: 14,
                    background: "var(--d-bg-elev)",
                    border: "1px solid var(--d-border)",
                    boxShadow: "0 18px 42px rgba(15, 23, 42, 0.22)",
                    zIndex: 80,
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      padding: "12px 14px",
                      borderBottom: "1px solid var(--d-border)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                      <strong style={{ fontSize: 13.5, color: "var(--d-heading)" }}>
                        Notifications
                      </strong>
                      {unreadNotices.length > 0 && (
                        <span className="swld-badge swld-badge-danger" style={{ fontSize: 10.5, padding: "2px 7px" }}>
                          {unreadNotices.length} new
                        </span>
                      )}
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                      <button
                        type="button"
                        className="swld-icon-btn"
                        style={{ width: 28, height: 28, borderRadius: 7 }}
                        onClick={toggleNoticeSound}
                        title={soundOn ? "Mute notice tone" : "Unmute notice tone"}
                      >
                        {soundOn ? <Volume2 size={13} /> : <VolumeX size={13} />}
                      </button>
                      {unreadNotices.length > 0 && (
                        <button
                          type="button"
                          className="swld-btn swld-btn-ghost swld-btn-sm"
                          style={{ padding: "4px 8px", fontSize: 11 }}
                          onClick={() => {
                            markNoticesReadOnServer([], { all: true });
                            notify("All notices marked as read");
                          }}
                        >
                          <CheckCheck size={12} /> Read all
                        </button>
                      )}
                    </div>
                  </div>

                  <div style={{ maxHeight: 330, overflowY: "auto" }}>
                    {visibleNotices.length === 0 ? (
                      <div style={{ padding: "28px 16px", textAlign: "center", color: "var(--d-subtle)", fontSize: 12.5 }}>
                        No notices yet.
                      </div>
                    ) : (
                      visibleNotices.slice(0, 8).map((n) => {
                        const unread = !isNoticeReadByUser(n, session.id);
                        const urgent = isUrgentNotice(n);
                        const targeted = isNoticeTargetedToSpecificPeople(n);
                        return (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              if (unread) markNoticesReadOnServer([n.id]);
                              setNotifOpen(false);
                              navigate("notices");
                            }}
                            style={{
                              width: "100%",
                              textAlign: "left",
                              border: "none",
                              borderBottom: "1px solid var(--d-border)",
                              background: unread ? "var(--d-soft)" : "transparent",
                              padding: "11px 14px",
                              cursor: "pointer",
                              display: "flex",
                              gap: 10,
                              alignItems: "flex-start",
                            }}
                          >
                            <span
                              style={{
                                width: 8,
                                height: 8,
                                borderRadius: "50%",
                                marginTop: 6,
                                flexShrink: 0,
                                background: unread
                                  ? urgent
                                    ? "#dc2626"
                                    : "#075b62"
                                  : "transparent",
                              }}
                            />
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginBottom: 3 }}>
                                {urgent && (
                                  <span className="swld-badge swld-badge-danger" style={{ fontSize: 9.5, padding: "1px 6px" }}>
                                    Urgent
                                  </span>
                                )}
                                {targeted && (
                                  <span className="swld-badge swld-badge-info" style={{ fontSize: 9.5, padding: "1px 6px" }}>
                                    <UserCheck size={9} /> Personal
                                  </span>
                                )}
                                <strong
                                  style={{
                                    fontSize: 12.5,
                                    color: "var(--d-heading)",
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                    whiteSpace: "nowrap",
                                  }}
                                >
                                  {n.title}
                                </strong>
                              </div>
                              <div
                                style={{
                                  fontSize: 11.5,
                                  color: "var(--d-muted)",
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {n.body}
                              </div>
                              <div style={{ fontSize: 10.5, color: "var(--d-subtle)", marginTop: 3 }}>
                                {n.author || "Admin"} · {formatDate(n.createdAt)} {formatTime(n.createdAt)}
                              </div>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>

                  <div
                    style={{
                      padding: "9px 12px",
                      background: "var(--d-soft)",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    {canAccess(session, "reminders") ? (
                      <button
                        type="button"
                        className="swld-btn swld-btn-ghost swld-btn-sm"
                        style={{ fontSize: 11.5, padding: "4px 8px" }}
                        onClick={() => {
                          setNotifOpen(false);
                          navigate("reminders");
                        }}
                      >
                        Reminders ({dueReminders})
                      </button>
                    ) : (
                      <span />
                    )}
                    <button
                      type="button"
                      className="swld-btn swld-btn-primary swld-btn-sm"
                      style={{ fontSize: 11.5, padding: "4px 10px" }}
                      onClick={() => {
                        setNotifOpen(false);
                        navigate("notices");
                      }}
                    >
                      View All Notices
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              className="swld-icon-btn"
              onClick={toggleTheme}
              title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
            >
              {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </div>
        </header>

        {(meta.syncing || meta.error || !meta.configured) && (
          <div
            style={{
              padding: "8px 24px",
              fontSize: 12,
              fontWeight: 600,
              background: meta.error || !meta.configured ? "var(--d-danger-soft)" : "var(--d-teal-soft)",
              color: meta.error || !meta.configured ? "var(--d-danger)" : "var(--d-teal-text)",
              borderBottom: "1px solid var(--d-border)",
            }}
          >
            {meta.error
              ? `Database sync issue: ${meta.error}`
              : !meta.configured
              ? "Supabase env vars missing — add SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY in .env.local"
              : "Syncing with Supabase database..."}
          </div>
        )}

        <main className="swld-content">
          <div className="swld-panel-anim">
            {effectiveTab === "overview" && (
              <OverviewTab db={db} session={session} onNavigate={navigate} />
            )}
            {effectiveTab === "blogs" && (
              <BlogTab db={db} session={session} notify={notify} />
            )}
            {effectiveTab === "employees" && (
              <PeopleTab
                key="employees"
                mode="employees"
                db={db}
                session={session}
                notify={notify}
                onQuickDoc={handleQuickDoc}
              />
            )}
            {effectiveTab === "interns" && (
              <PeopleTab
                key="interns"
                mode="interns"
                db={db}
                session={session}
                notify={notify}
                onQuickDoc={handleQuickDoc}
              />
            )}
            {effectiveTab === "documents" && (
              canAccess(session, "documents") ? (
                <DocumentsTab
                  key={quickDoc?._ts || "docs"}
                  db={db}
                  session={session}
                  notify={notify}
                  initialDoc={quickDoc}
                />
              ) : (
                <MyDocumentsView db={db} session={session} />
              )
            )}
            {effectiveTab === "my_documents" && (
              <MyDocumentsView db={db} session={session} />
            )}
            {effectiveTab === "leads" && (
              <LeadsTab
                db={db}
                session={session}
                notify={notify}
                onOpenChatGroup={handleOpenChatGroup}
              />
            )}
            {effectiveTab === "chat" && (
              <ChatTab
                db={db}
                session={session}
                notify={notify}
                activeGroupId={activeGroupId}
                onSelectGroup={setActiveGroupId}
              />
            )}
            {effectiveTab === "notices" && (
              <NoticesTab db={db} session={session} notify={notify} />
            )}
            {effectiveTab === "reminders" && (
              <RemindersTab db={db} session={session} notify={notify} />
            )}
            {effectiveTab === "attendance" && (
              <AttendanceTab db={db} session={session} notify={notify} />
            )}
            {effectiveTab === "salary" && (
              <SalaryTab db={db} session={session} notify={notify} />
            )}
            {effectiveTab === "work" && (
              <WorkTab
                db={db}
                session={session}
                notify={notify}
                onCreateInvoice={(client) => {
                  setInvoicePrefill({ client, quotation: null, _ts: Date.now() });
                  navigate("invoices");
                }}
              />
            )}
            {effectiveTab === "quotations" && (
              <QuotationTab
                db={db}
                session={session}
                notify={notify}
                onConvertToInvoice={(quote) => {
                  setInvoicePrefill({ client: null, quotation: quote, _ts: Date.now() });
                  navigate("invoices");
                  notify(`Converted ${quote.quoteNo} into Invoice draft!`);
                }}
              />
            )}
            {effectiveTab === "invoices" && (
              <InvoiceTab
                key={invoicePrefill?._ts || "invoices"}
                db={db}
                session={session}
                notify={notify}
                initialClient={invoicePrefill?.client || null}
                initialQuotation={invoicePrefill?.quotation || null}
              />
            )}
            {effectiveTab === "activity" && (
              <ActivityTab db={db} session={session} notify={notify} />
            )}
            {effectiveTab === "trash" && session?.userType === "admin" && (
              <TrashTab db={db} session={session} notify={notify} />
            )}
            {effectiveTab === "settings" && (
              <SettingsTab db={db} session={session} notify={notify} />
            )}
          </div>
        </main>
      </div>

      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        db={db}
        session={session}
        onNavigate={navigate}
      />

      {/* Full-Screen Centered Urgent Notice Popup with Blurred Backdrop */}
      {activeUrgentPopup && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="urgent-notice-title"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            background: "rgba(15, 23, 42, 0.58)",
            backdropFilter: "blur(10px)",
            WebkitBackdropFilter: "blur(10px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 20,
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: 500,
              borderRadius: 18,
              background: "var(--d-bg-elev)",
              border: "1px solid rgba(220, 38, 38, 0.45)",
              boxShadow: "0 28px 70px rgba(0, 0, 0, 0.35)",
              padding: "26px 26px 22px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 14 }}>
              <span
                className="swld-badge swld-badge-danger"
                style={{ fontSize: 11.5, padding: "5px 10px", letterSpacing: "0.05em", textTransform: "uppercase" }}
              >
                <AlertTriangle size={13} /> Urgent Notice
              </span>
              {unreadUrgentNotices.length > 1 && (
                <span style={{ fontSize: 11.5, fontWeight: 700, color: "var(--d-subtle)" }}>
                  1 of {unreadUrgentNotices.length}
                </span>
              )}
            </div>

            <h2
              id="urgent-notice-title"
              style={{
                fontFamily: "var(--font-head)",
                fontSize: 21,
                fontWeight: 800,
                color: "var(--d-heading)",
                lineHeight: 1.28,
                marginBottom: 10,
              }}
            >
              {activeUrgentPopup.title}
            </h2>

            <div
              style={{
                fontSize: 14,
                lineHeight: 1.65,
                color: "var(--d-text)",
                whiteSpace: "pre-wrap",
                background: "var(--d-soft)",
                border: "1px solid var(--d-border)",
                borderRadius: 12,
                padding: "14px 16px",
                maxHeight: "42vh",
                overflowY: "auto",
                marginBottom: 14,
              }}
            >
              {activeUrgentPopup.body}
            </div>

            <div
              style={{
                fontSize: 12,
                color: "var(--d-subtle)",
                marginBottom: 18,
                display: "flex",
                justifyContent: "space-between",
                gap: 8,
                flexWrap: "wrap",
              }}
            >
              <span>
                Posted by <strong style={{ color: "var(--d-heading)" }}>{activeUrgentPopup.author || "Admin"}</strong>
              </span>
              <span>
                {formatDate(activeUrgentPopup.createdAt)} · {formatTime(activeUrgentPopup.createdAt)}
              </span>
            </div>

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button
                type="button"
                className="swld-btn swld-btn-primary"
                style={{ flex: 1, justifyContent: "center", padding: "11px 16px" }}
                onClick={() => {
                  markNoticesReadOnServer([activeUrgentPopup.id]);
                  notify("Urgent notice acknowledged");
                }}
              >
                <CheckCircle2 size={16} /> Acknowledge &amp; Mark as Read
              </button>
              <button
                type="button"
                className="swld-btn swld-btn-ghost"
                onClick={() => {
                  markNoticesReadOnServer([activeUrgentPopup.id]);
                  navigate("notices");
                }}
              >
                Open Notices
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Priority-Based Repeating Reminder Alarm (High = Full-screen blurred popup, Medium/Low = Floating card) */}
      {activeAlarm?.reminder &&
        (String(activeAlarm.reminder.priority || "Medium").toLowerCase() === "high" ? (
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="high-alarm-title"
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 10001,
              background: "rgba(15, 23, 42, 0.62)",
              backdropFilter: "blur(10px)",
              WebkitBackdropFilter: "blur(10px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 20,
            }}
          >
            <div
              style={{
                width: "100%",
                maxWidth: 460,
                borderRadius: 18,
                background: "var(--d-bg-elev)",
                border: "1px solid rgba(220, 38, 38, 0.55)",
                boxShadow: "0 28px 70px rgba(0, 0, 0, 0.4)",
                padding: "26px 26px 22px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
                <span
                  className="swld-badge swld-badge-danger"
                  style={{ fontSize: 11.5, padding: "5px 10px", letterSpacing: "0.05em", textTransform: "uppercase" }}
                >
                  <AlarmClock size={13} /> High Priority Alarm
                </span>
                <span style={{ fontSize: 11.5, fontWeight: 700, color: "var(--d-subtle)" }}>
                  {activeAlarm.reminder.time}
                </span>
              </div>

              <h2
                id="high-alarm-title"
                style={{
                  fontFamily: "var(--font-head)",
                  fontSize: 21,
                  fontWeight: 800,
                  color: "var(--d-heading)",
                  lineHeight: 1.28,
                  marginBottom: 10,
                }}
              >
                {activeAlarm.reminder.title}
              </h2>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                  background: "var(--d-soft)",
                  border: "1px solid var(--d-border)",
                  borderRadius: 12,
                  padding: "12px 14px",
                  marginBottom: 18,
                  fontSize: 12.5,
                  color: "var(--d-muted)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <Clock size={13} /> Scheduled: {formatDate(activeAlarm.reminder.date)} at {activeAlarm.reminder.time}
                </div>
                <div>
                  Scope:{" "}
                  <strong style={{ color: "var(--d-heading)" }}>
                    {getReminderScopeLabel(activeAlarm.reminder)}
                  </strong>
                </div>
                {activeAlarm.reminder.createdByName &&
                  activeAlarm.reminder.createdById !== session.id && (
                    <div>Assigned by {activeAlarm.reminder.createdByName}</div>
                  )}
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="swld-btn swld-btn-danger"
                  style={{ flex: 1, justifyContent: "center", padding: "11px 14px" }}
                  onClick={() => handleDismissAlarm(activeAlarm.reminder)}
                >
                  <VolumeX size={15} /> Stop Alarm
                </button>
                <button
                  type="button"
                  className="swld-btn swld-btn-primary"
                  style={{ flex: 1, justifyContent: "center", padding: "11px 14px" }}
                  onClick={() => handleCompleteAlarm(activeAlarm.reminder)}
                >
                  <CheckCircle2 size={15} /> Mark Done
                </button>
                <button
                  type="button"
                  className="swld-btn swld-btn-ghost"
                  onClick={() => handleSnoozeAlarm(activeAlarm.reminder, 5)}
                >
                  Snooze 5m
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div
            role="alert"
            style={{
              position: "fixed",
              right: 22,
              bottom: toast ? 76 : 22,
              zIndex: 9990,
              width: 350,
              maxWidth: "calc(100vw - 32px)",
              borderRadius: 14,
              background: "var(--d-bg-elev)",
              border: `1px solid ${
                String(activeAlarm.reminder.priority || "Medium").toLowerCase() === "low"
                  ? "var(--d-teal)"
                  : "var(--d-warn)"
              }`,
              boxShadow: "0 18px 42px rgba(15, 23, 42, 0.28)",
              padding: "14px 16px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 6 }}>
              <span
                className={`swld-badge ${
                  String(activeAlarm.reminder.priority || "Medium").toLowerCase() === "low"
                    ? "swld-badge-info"
                    : "swld-badge-warn"
                }`}
                style={{ fontSize: 10.5, padding: "2px 8px" }}
              >
                <AlarmClock size={11} /> {activeAlarm.reminder.priority || "Medium"} Reminder
              </span>
              <span style={{ fontSize: 11, color: "var(--d-subtle)", fontWeight: 600 }}>
                {activeAlarm.reminder.time}
              </span>
            </div>
            <div style={{ fontSize: 14.5, fontWeight: 800, color: "var(--d-heading)", marginBottom: 4 }}>
              {activeAlarm.reminder.title}
            </div>
            <div style={{ fontSize: 11.5, color: "var(--d-subtle)", marginBottom: 12 }}>
              {formatDate(activeAlarm.reminder.date)} ·{" "}
              {getReminderScopeLabel(activeAlarm.reminder)}
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <button
                type="button"
                className="swld-btn swld-btn-danger swld-btn-sm"
                onClick={() => handleDismissAlarm(activeAlarm.reminder)}
              >
                <VolumeX size={12} /> Stop Alarm
              </button>
              <button
                type="button"
                className="swld-btn swld-btn-primary swld-btn-sm"
                onClick={() => handleCompleteAlarm(activeAlarm.reminder)}
              >
                <CheckCircle2 size={12} /> Done
              </button>
              <button
                type="button"
                className="swld-btn swld-btn-ghost swld-btn-sm"
                onClick={() => handleSnoozeAlarm(activeAlarm.reminder, 5)}
              >
                Snooze 5m
              </button>
            </div>
          </div>
        ))}

      {toast && (
        <div className="swld-toast" role="status">
          <CheckCircle2 size={16} />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

