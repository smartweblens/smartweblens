"use client";

import React from "react";
import {
  Users,
  GraduationCap,
  Inbox,
  FileText,
  CheckSquare,
  CalendarCheck,
  Bell,
  ArrowRight,
  Award,
  MessageSquare,
  Sparkles,
} from "lucide-react";
import { blogPosts } from "@/data/blog-posts";
import { formatDate, formatTime, todayISO, canAccess } from "@/lib/admin-store";
import {
  canPostNotices,
  isNoticeVisibleToUser,
  isUrgentNotice,
} from "@/lib/notice-utils";

export default function OverviewTab({ db, session, onNavigate }) {
  const isSuperAdmin = session?.userType === "admin";
  const today = todayISO();
  const todayMap = db.attendance?.[today] || {};
  const presentCount = Object.values(todayMap).filter((v) => v.status === "Present").length;
  const totalStaff = (db.employees?.length || 0) + (db.interns?.length || 0);
  const myAttendanceStatus = todayMap[session?.id]?.status || "Unmarked";
  const newLeads = (db.leads || []).filter((l) => l.status === "New").length;
  const totalBlogs = blogPosts.length + (db.blogs?.length || 0);
  const openTasks = (db.tasks || []).filter((t) => t.status !== "Done").length;
  const doneTasks = (db.tasks || []).filter((t) => t.status === "Done").length;
  const taskPct =
    (db.tasks?.length || 0) > 0
      ? Math.round((doneTasks / db.tasks.length) * 100)
      : 0;
  const pendingReminders = (db.reminders || []).filter((r) => !r.done).length;

  const kpis = [
    {
      label: "Employees",
      value: db.employees?.length || 0,
      hint: `${(db.employees || []).filter((e) => e.status === "Active").length} active accounts`,
      icon: Users,
      tab: "employees",
    },
    {
      label: "Interns",
      value: db.interns?.length || 0,
      hint: `${(db.interns || []).filter((i) => i.status === "Active").length} currently training`,
      icon: GraduationCap,
      tab: "interns",
    },
    {
      label: "Contact Leads",
      value: db.leads?.length || 0,
      hint: `${newLeads} new inquiries`,
      icon: Inbox,
      tab: "leads",
    },
    {
      label: "Blog Posts",
      value: totalBlogs,
      hint: `${(db.blogs || []).length} added from admin`,
      icon: FileText,
      tab: "blogs",
    },
    {
      label: "Open Tasks",
      value: openTasks,
      hint: `${taskPct}% completed overall`,
      icon: CheckSquare,
      tab: "work",
    },
    {
      label: isSuperAdmin ? "Present Today" : "My Attendance Today",
      value: isSuperAdmin ? `${presentCount}/${totalStaff}` : myAttendanceStatus,
      hint: formatDate(today),
      icon: CalendarCheck,
      tab: "attendance",
    },
  ];

  // Weekly activity bar distribution
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const bars = [48, 65, 58, 86, 74, 92, 62];

  const quickActions = [
    { label: "New Blog Post", tab: "blogs", icon: FileText },
    { label: "Generate Certificate", tab: "documents", icon: Award },
    { label: "Open Team Chat", tab: "chat", icon: MessageSquare },
    { label: canPostNotices(session, db) ? "Post Notice" : "View Notices", tab: "notices", icon: Bell },
    { label: "Add Employee", tab: "employees", icon: Users },
    { label: "Add Intern", tab: "interns", icon: GraduationCap },
  ].filter((a) => canAccess(session, a.tab));

  return (
    <div>
      {/* Welcome Banner */}
      <div
        className="swld-card"
        style={{
          marginBottom: 20,
          background: "var(--d-card)",
          borderColor: "var(--d-border)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          flexWrap: "wrap",
        }}
      >
        <div>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
            <Sparkles size={14} style={{ color: "var(--d-teal)" }} />
            <span style={{ fontSize: 11.5, fontWeight: 700, color: "var(--d-teal-text)", textTransform: "uppercase", letterSpacing: "0.08em" }}>
              {session?.role || "Workspace"}
            </span>
          </div>
          <h2 style={{ fontFamily: "var(--font-head)", fontSize: 22, fontWeight: 800, color: "var(--d-heading)" }}>
            Welcome back, {session?.name || "Admin"}
          </h2>
          <p style={{ fontSize: 13.5, color: "var(--d-muted)", marginTop: 4 }}>
            {newLeads} new leads, {pendingReminders} pending reminders, and {openTasks} active tasks need attention.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {quickActions.slice(0, 3).map((a) => {
            const Icon = a.icon;
            return (
              <button
                key={a.label}
                type="button"
                className="swld-btn swld-btn-primary swld-btn-sm"
                onClick={() => onNavigate(a.tab)}
              >
                <Icon size={14} />
                {a.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="swld-kpi-grid">
        {kpis.map((k) => {
          const Icon = k.icon;
          const allowed = canAccess(session, k.tab);
          return (
            <div
              key={k.label}
              className="swld-kpi"
              style={{ cursor: allowed ? "pointer" : "default" }}
              onClick={() => allowed && onNavigate(k.tab)}
            >
              <div>
                <div className="swld-kpi-label">{k.label}</div>
                <div className="swld-kpi-value">{k.value}</div>
                <div className="swld-kpi-hint">{k.hint}</div>
              </div>
              <div className="swld-kpi-icon">
                <Icon size={21} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts + Quick Links */}
      <div className="swld-grid-split" style={{ marginBottom: 18 }}>
        <div className="swld-card">
          <div className="swld-card-head">
            <div>
              <div className="swld-card-title">Weekly Workspace Productivity</div>
              <div className="swld-card-sub">Task completion & team engagement trend</div>
            </div>
            <span className="swld-badge swld-badge-success">{taskPct}% Tasks Done</span>
          </div>
          <div className="swld-chart-bars">
            {days.map((day, idx) => (
              <div key={day} className="swld-bar-col">
                <div style={{ fontSize: 10.5, color: "var(--d-subtle)", fontWeight: 700 }}>
                  {bars[idx]}%
                </div>
                <div className="swld-bar" style={{ height: `${bars[idx]}%` }} />
                <div style={{ fontSize: 11.5, color: "var(--d-muted)", fontWeight: 600 }}>
                  {day}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="swld-card">
          <div className="swld-card-head">
            <div>
              <div className="swld-card-title">Quick Actions</div>
              <div className="swld-card-sub">Shortcuts based on your assigned access</div>
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(175px, 1fr))", gap: 10 }}>
            {quickActions.map((a) => {
              const Icon = a.icon;
              return (
                <button
                  key={a.label}
                  type="button"
                  className="swld-btn swld-btn-ghost"
                  style={{ justifyContent: "space-between", padding: "12px 14px" }}
                  onClick={() => onNavigate(a.tab)}
                >
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                    <Icon size={15} style={{ color: "var(--d-teal)" }} />
                    {a.label}
                  </span>
                  <ArrowRight size={14} />
                </button>
              );
            })}
          </div>

          <div style={{ marginTop: 18, paddingTop: 14, borderTop: "1px solid var(--d-border)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 6 }}>
              <span style={{ color: "var(--d-muted)", fontWeight: 600 }}>Sprint Completion</span>
              <span style={{ color: "var(--d-teal-text)", fontWeight: 800 }}>
                {doneTasks}/{db.tasks?.length || 0} Done
              </span>
            </div>
            <div className="swld-progress">
              <span style={{ width: `${taskPct}%` }} />
            </div>
          </div>
        </div>
      </div>

      {/* Notices + Recent Activity */}
      <div className="swld-grid-2">
        <div className="swld-card">
          <div className="swld-card-head">
            <div className="swld-card-title">Latest Notices</div>
            {canAccess(session, "notices") && (
              <button type="button" className="swld-btn swld-btn-ghost swld-btn-sm" onClick={() => onNavigate("notices")}>
                View All
              </button>
            )}
          </div>
          {(db.notices || [])
            .filter((n) => isNoticeVisibleToUser(n, session, db))
            .slice(0, 3)
            .map((n) => (
            <div
              key={n.id}
              style={{
                padding: "12px 0",
                borderBottom: "1px solid var(--d-border)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                <span className={`swld-badge ${isUrgentNotice(n) ? "swld-badge-danger" : "swld-badge-info"}`}>
                  {n.category}
                </span>
                <strong style={{ fontSize: 13.5, color: "var(--d-heading)" }}>{n.title}</strong>
              </div>
              <p style={{ fontSize: 12.5, color: "var(--d-muted)", lineHeight: 1.5 }}>{n.body}</p>
            </div>
          ))}
        </div>

        <div className="swld-card">
          <div className="swld-card-head">
            <div className="swld-card-title">Recent Activity</div>
            {canAccess(session, "activity") && (
              <button type="button" className="swld-btn swld-btn-ghost swld-btn-sm" onClick={() => onNavigate("activity")}>
                Audit Log
              </button>
            )}
          </div>
          {(db.activity || []).slice(0, 5).map((act) => (
            <div
              key={act.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 10,
                padding: "10px 0",
                borderBottom: "1px solid var(--d-border)",
                fontSize: 12.5,
              }}
            >
              <div>
                <span className="swld-badge swld-badge-neutral" style={{ marginRight: 8 }}>
                  {act.type}
                </span>
                <span style={{ color: "var(--d-text)" }}>{act.message}</span>
              </div>
              <span style={{ color: "var(--d-subtle)", whiteSpace: "nowrap", fontSize: 11.5 }}>
                {formatTime(act.createdAt)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

