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
} from "lucide-react";
import { gsap, useGSAP } from "@/lib/gsap";
import {
  ADMIN_MODULES,
  canAccess,
  clearRevokedState,
  getInitials,
  hydrateAdminSession,
  logoutUser,
  refreshAdminState,
  setAdminTheme,
  useAdminDB,
  useAdminMeta,
  useAdminSession,
  useAdminTheme,
} from "@/lib/admin-store";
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

  // Hydrate authenticated session & live Supabase state on mount + periodic status/permission sync
  // (Group Chat & DMs run their own ultra-lightweight 1.2s sync via /api/chat/sync)
  useEffect(() => {
    hydrateAdminSession();
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        refreshAdminState();
      }
    }, 7000);
    const onFocus = () => {
      refreshAdminState();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") refreshAdminState();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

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

  const badges = {
    leads: (db.leads || []).filter((l) => l.status === "New").length,
    reminders: (db.reminders || []).filter((r) => !r.done).length,
    notices: (db.notices || []).length,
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

  if (!mounted || !session) {
    return (
      <div
        className="swld-app"
        data-theme={theme}
        style={{ alignItems: "center", justifyContent: "center" }}
      >
        <div style={{ textAlign: "center", color: "var(--d-muted)" }}>
          <Lock size={28} style={{ color: "var(--d-teal)", margin: "0 auto 10px" }} />
          <div style={{ fontSize: 13.5, fontWeight: 600 }}>Checking admin session...</div>
        </div>
      </div>
    );
  }

  const activeMeta =
    effectiveTab === "my_documents"
      ? { id: "my_documents", label: "My Documents" }
      : ADMIN_MODULES.find((m) => m.id === effectiveTab);
  const dueReminders = (db.reminders || []).filter((r) => !r.done).length;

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

            {canAccess(session, "reminders") && (
              <button
                type="button"
                className="swld-icon-btn"
                onClick={() => navigate("reminders")}
                title="Pending Reminders"
              >
                <Bell size={17} />
                {dueReminders > 0 && <span className="swld-dot-ping" />}
              </button>
            )}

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

      {toast && (
        <div className="swld-toast" role="status">
          <CheckCircle2 size={16} />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

